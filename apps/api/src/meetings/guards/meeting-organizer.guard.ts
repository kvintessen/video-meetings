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
 * который должен идти раньше в @UseGuards) — организатор встречи из
 * :meetingId (Meeting.organizerId), а не просто её участник. Строже
 * MeetingParticipantGuard: организатор всегда участник, но не наоборот —
 * используется там, где на операцию должен иметь право только создатель
 * встречи (например, удаление файла). 401, если используется без
 * JwtAuthGuard перед ним; 404, если встречи нет; 403, если пользователь не
 * организатор.
 */
@Injectable()
export class MeetingOrganizerGuard implements CanActivate {
  constructor(
    @Inject(MEETINGS_REPOSITORY) private readonly meetings: MeetingsRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.user) {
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

    if (meeting.organizerId !== request.user.sub) {
      throw new ForbiddenException(
        'Только организатор встречи может выполнить это действие',
      );
    }

    return true;
  }
}
