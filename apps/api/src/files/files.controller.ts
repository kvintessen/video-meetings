import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import type { Response } from 'express';
import { CurrentUploadToken } from '../auth/decorators/current-upload-token.decorator';
// isolatedModules + emitDecoratorMetadata: тип в декорированной сигнатуре
// нужно импортировать через `import type`
import type { UploadTokenPayload } from '../auth/dto/upload-token.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UploadTokenGuard } from '../auth/guards/upload-token.guard';
import { MeetingOrganizerGuard } from '../meetings/guards/meeting-organizer.guard';
import { MeetingParticipantGuard } from '../meetings/guards/meeting-participant.guard';
import { DeleteMeetingFileCommand, UploadMeetingFileCommand } from './commands';
import {
  MeetingFileResponse,
  toMeetingFileResponse,
} from './dto/meeting-file-response.dto';
import { UploadMeetingFileQueryDto } from './dto/upload-meeting-file.dto';
import { MeetingFileInterceptor } from './interceptors/meeting-file.interceptor';
import { GetMeetingFileContentQuery, ListMeetingFilesQuery } from './queries';

/**
 * `filename*` (RFC 5987) покрывает не-ASCII имена для современных браузеров;
 * `filename` — ASCII-fallback (непечатаемые/не-ASCII символы заменяются,
 * кавычки — на одинарные, обратный слеш экранируется как `\\` — иначе он
 * читается как quoted-pair и "съедает" следующий символ заголовка, включая
 * закрывающую кавычку, по грамматике RFC 6266 quoted-string).
 */
function buildContentDisposition(originalName: string): string {
  const asciiFallback =
    originalName
      .replace(/[^\x20-\x7E]/g, '_')
      .replace(/"/g, "'")
      .replace(/\\/g, '\\\\') || 'file';

  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(originalName)}`;
}

@Controller('meetings/:meetingId/files')
export class FilesController {
  constructor(
    private readonly commands: CommandBus,
    private readonly queries: QueryBus,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard, MeetingParticipantGuard)
  async list(
    @Param('meetingId') meetingId: string,
  ): Promise<MeetingFileResponse[]> {
    const files = await this.queries.execute(
      new ListMeetingFilesQuery(meetingId),
    );

    return files.map(toMeetingFileResponse);
  }

  @Get(':fileId')
  @UseGuards(JwtAuthGuard, MeetingParticipantGuard)
  async download(
    @Param('meetingId') meetingId: string,
    @Param('fileId') fileId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { file, stream } = await this.queries.execute(
      new GetMeetingFileContentQuery(meetingId, fileId),
    );

    // Заголовки выставляются на passthrough-Response до возврата
    // StreamableFile: уже выставленный Content-Type Nest уважает и не
    // подменяет его на application/octet-stream.
    res.set({
      'Content-Type': file.mimeType,
      'Content-Disposition': buildContentDisposition(file.originalName),
      'Content-Length': String(file.sizeBytes),
    });

    // Node's `stream.pipe(response)` (используется внутри StreamableFile) не
    // уничтожает источник, если клиент обрывает соединение раньше, чем поток
    // дочитан, — иначе при большом количестве прерванных скачиваний утекают
    // файловые дескрипторы. `destroy()` после штатного завершения безопасен
    // (no-op на уже закрытом потоке).
    res.once('close', () => {
      if (!stream.destroyed) {
        stream.destroy();
      }
    });

    return new StreamableFile(stream);
  }

  @Post()
  @UseGuards(UploadTokenGuard)
  @UseInterceptors(MeetingFileInterceptor)
  async upload(
    @CurrentUploadToken() uploadToken: UploadTokenPayload,
    @Param('meetingId') meetingId: string,
    @Query() { category }: UploadMeetingFileQueryDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<MeetingFileResponse> {
    if (!file) {
      throw new BadRequestException('Файл обязателен');
    }

    const meetingFile = await this.commands.execute(
      new UploadMeetingFileCommand(meetingId, uploadToken.sub, category, {
        originalName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storagePath: file.filename,
      }),
    );

    return toMeetingFileResponse(meetingFile);
  }

  @Delete(':fileId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard, MeetingOrganizerGuard)
  async remove(
    @Param('meetingId') meetingId: string,
    @Param('fileId') fileId: string,
  ): Promise<void> {
    await this.commands.execute(
      new DeleteMeetingFileCommand(meetingId, fileId),
    );
  }
}
