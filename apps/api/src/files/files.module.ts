import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UploadTokenGuard } from '../auth/guards/upload-token.guard';
import { MeetingOrganizerGuard } from '../meetings/guards/meeting-organizer.guard';
import { MeetingParticipantGuard } from '../meetings/guards/meeting-participant.guard';
import { MeetingsModule } from '../meetings/meetings.module';
import { FILES_COMMAND_HANDLERS } from './commands';
import { FILES_REPOSITORY } from './files.repository';
import { FilesController } from './files.controller';
import { MeetingFilesConfigService } from './meeting-files.config';
import { FILES_QUERY_HANDLERS } from './queries';
import { PrismaFilesRepository } from './prisma-files.repository';
import { FILE_STORAGE } from './storage/file-storage';
import { LocalFileStorage } from './storage/local-file-storage';

@Module({
  // AuthModule — за JwtService для JwtAuthGuard/UploadTokenGuard;
  // MeetingsModule — за MeetingParticipantGuard/MeetingOrganizerGuard/
  // MEETINGS_REPOSITORY для guard'ов участия и организатора (см. exports в
  // meetings.module.ts). Все классы переобъявлены как провайдеры этого
  // модуля по тому же паттерну, что и в MeetingsModule.
  imports: [CqrsModule, AuthModule, MeetingsModule],
  controllers: [FilesController],
  providers: [
    JwtAuthGuard,
    UploadTokenGuard,
    MeetingParticipantGuard,
    MeetingOrganizerGuard,
    MeetingFilesConfigService,
    { provide: FILES_REPOSITORY, useClass: PrismaFilesRepository },
    { provide: FILE_STORAGE, useClass: LocalFileStorage },
    ...FILES_COMMAND_HANDLERS,
    ...FILES_QUERY_HANDLERS,
  ],
})
export class FilesModule {}
