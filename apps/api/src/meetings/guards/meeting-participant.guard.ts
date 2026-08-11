import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticatedRequest } from '../../auth/guards/jwt-auth.guard';
import { MEETINGS_REPOSITORY } from '../meetings.repository';
import type { MeetingsRepository } from '../meetings.repository';

/**
 * Проверяет, что текущий пользователь (положен в request.user JwtAuthGuard'ом,
 * который должен идти раньше в @UseGuards) состоит в MeetingParticipant
 * встречи из :meetingId. 401, если этот guard используется без JwtAuthGuard
 * перед ним (request.user не заполнен); 404, если встречи нет; 403, если не участник.
 */
@Injectable()
export class MeetingParticipantGuard implements CanActivate {
  constructor(
    @Inject(MEETINGS_REPOSITORY) private readonly meetings: MeetingsRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.user) {
      // Защита от неправильного порядка в @UseGuards(...): без JwtAuthGuard
      // перед этим guard'ом request.user не заполнен.
      throw new UnauthorizedException('Требуется access-токен');
    }

    // Express 5 типизирует params как Record<string, string | string[]>
    // (повторяющиеся сегменты пути технически возможны в других раутерах);
    // для :meetingId в этом приложении это всегда одиночная строка.
    const meetingId = request.params.meetingId as string;

    const meeting = await this.meetings.findById(meetingId);

    if (!meeting) {
      throw new NotFoundException('Встреча не найдена');
    }

    const isParticipant = meeting.participants.some(
      (participant) => participant.userId === request.user.sub,
    );

    if (!isParticipant) {
      throw new ForbiddenException('Вы не участник этой встречи');
    }

    return true;
  }
}
