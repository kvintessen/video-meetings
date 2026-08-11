import {
  BadRequestException,
  Controller,
  Param,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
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

@Controller('meetings/:meetingId/files')
export class FilesController {
  constructor(private readonly commands: CommandBus) {}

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
