import {
  BadRequestException,
  Controller,
  Get,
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
import { CurrentUser } from '../auth/decorators/current-user.decorator';
// isolatedModules + emitDecoratorMetadata: тип в декорированной сигнатуре
// нужно импортировать через `import type`
import type { JwtPayload } from '../auth/dto/auth-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MeetingParticipantGuard } from '../meetings/guards/meeting-participant.guard';
import { UploadMeetingFileCommand } from './commands';
import {
  MeetingFileResponse,
  toMeetingFileResponse,
} from './dto/meeting-file-response.dto';
import { UploadMeetingFileQueryDto } from './dto/upload-meeting-file.dto';
import { MeetingFileInterceptor } from './interceptors/meeting-file.interceptor';
import { GetMeetingFileContentQuery, ListMeetingFilesQuery } from './queries';

/**
 * `filename*` (RFC 5987) покрывает не-ASCII имена для современных браузеров;
 * `filename` — ASCII-fallback (непечатаемые/не-ASCII символы и кавычки
 * заменяются, чтобы не сломать синтаксис заголовка).
 */
function buildContentDisposition(originalName: string): string {
  const asciiFallback =
    originalName.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, "'") || 'file';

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

    res.set({
      'Content-Type': file.mimeType,
      'Content-Disposition': buildContentDisposition(file.originalName),
      'Content-Length': String(file.sizeBytes),
    });

    return new StreamableFile(stream);
  }

  @Post()
  @UseGuards(JwtAuthGuard, MeetingParticipantGuard)
  @UseInterceptors(MeetingFileInterceptor)
  async upload(
    @CurrentUser() user: JwtPayload,
    @Param('meetingId') meetingId: string,
    @Query() { category }: UploadMeetingFileQueryDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<MeetingFileResponse> {
    if (!file) {
      throw new BadRequestException('Файл обязателен');
    }

    const meetingFile = await this.commands.execute(
      new UploadMeetingFileCommand(meetingId, user.sub, category, {
        originalName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storagePath: file.filename,
      }),
    );

    return toMeetingFileResponse(meetingFile);
  }
}
