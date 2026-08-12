import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import {
  UPLOAD_TOKEN_SCOPE,
  UploadTokenPayload,
} from '../dto/upload-token.dto';
import { extractBearerToken } from './jwt-auth.guard';

export interface UploadTokenRequest extends Request {
  user: UploadTokenPayload;
}

/**
 * Проверяет upload-токен (подпись и `exp` — через тот же JwtService.verifyAsync,
 * что и JwtAuthGuard; claim `scope === 'file-upload'`; claim `meetingId`
 * совпадает с :meetingId маршрута) и кладёт payload в request.user. Заменяет
 * собой связку JwtAuthGuard + MeetingParticipantGuard на
 * `POST /meetings/:meetingId/files`: в отличие от MeetingParticipantGuard, в
 * базу не ходит и не проверяет, существует ли встреча ещё, — доверяет
 * claim'у meetingId, положенному в токен на момент его выдачи участнику
 * (см. UploadTokenService.issue и MeetingsController.issueUploadToken).
 */
@Injectable()
export class UploadTokenGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<UploadTokenRequest>();
    const token = extractBearerToken(request);

    if (!token) {
      throw new UnauthorizedException('Требуется upload-токен');
    }

    let payload: UploadTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<UploadTokenPayload>(token);
    } catch {
      throw new UnauthorizedException('Невалидный или истёкший upload-токен');
    }

    if (payload.scope !== UPLOAD_TOKEN_SCOPE) {
      throw new UnauthorizedException('Требуется upload-токен');
    }

    // Express 5 типизирует params как Record<string, string | string[]>
    // (повторяющиеся сегменты пути технически возможны в других раутерах);
    // для :meetingId в этом приложении это всегда одиночная строка.
    const meetingId = request.params.meetingId as string;

    if (payload.meetingId !== meetingId) {
      throw new ForbiddenException('Upload-токен выдан для другой встречи');
    }

    request.user = payload;
    return true;
  }
}
