import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UploadTokenService } from '../auth/upload-token.service';
import { MEETINGS_COMMAND_HANDLERS } from './commands';
import { MeetingOrganizerGuard } from './guards/meeting-organizer.guard';
import { MeetingParticipantGuard } from './guards/meeting-participant.guard';
import { MEETINGS_REPOSITORY } from './meetings.repository';
import { MeetingsController } from './meetings.controller';
import { PrismaMeetingsRepository } from './prisma-meetings.repository';
import { MEETINGS_QUERY_HANDLERS } from './queries';

@Module({
  // AuthModule — за JwtService для JwtAuthGuard (см. providers ниже).
  // Пользователя по e-mail для AddParticipant ищем через FindUserByEmailQuery
  // по общей шине CQRS (обработчик регистрируется в UsersModule) — без
  // imports: [UsersModule], как и связка auth/users.
  imports: [CqrsModule, AuthModule],
  controllers: [MeetingsController],
  providers: [
    {
      provide: MEETINGS_REPOSITORY,
      useClass: PrismaMeetingsRepository,
    },
    // Переобъявлены как провайдеры этого модуля: классы видны через export
    // из AuthModule, но для конструирования (JwtService) нужен доступ к
    // импортированному в этом модуле JwtModule (реэкспортирован AuthModule).
    JwtAuthGuard,
    UploadTokenService,
    MeetingParticipantGuard,
    MeetingOrganizerGuard,
    ...MEETINGS_COMMAND_HANDLERS,
    ...MEETINGS_QUERY_HANDLERS,
  ],
  // MeetingParticipantGuard, MeetingOrganizerGuard и MEETINGS_REPOSITORY — за
  // FilesModule: маршруты meetings/:meetingId/files переиспользуют guard'ы
  // этого модуля, тем же способом, каким MeetingsModule сам переобъявляет
  // JwtAuthGuard из AuthModule (см. комментарий выше).
  exports: [
    MeetingParticipantGuard,
    MeetingOrganizerGuard,
    MEETINGS_REPOSITORY,
  ],
})
export class MeetingsModule {}
