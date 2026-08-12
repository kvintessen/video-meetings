import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { JwtPayload } from '../dto/auth-response.dto';
import { UPLOAD_TOKEN_SCOPE } from '../dto/upload-token.dto';

export interface AuthenticatedRequest extends Request {
  user: JwtPayload;
}

export function extractBearerToken(request: Request): string | undefined {
  const [type, token] = (request.headers.authorization ?? '').split(' ');

  return type === 'Bearer' ? token : undefined;
}

/**
 * Проверяет JWT из заголовка Authorization и кладёт payload в request.user.
 * Upload-токен (`auth/upload-token.service.ts`) подписан тем же секретом и
 * иначе прошёл бы эту проверку как обычный access-токен — claim `scope`
 * явно отклоняет его здесь: единственный маршрут, который его принимает
 * (`POST /meetings/:meetingId/files`), стоит за `UploadTokenGuard`, не за
 * этим guard'ом.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(request);

    if (!token) {
      throw new UnauthorizedException('Требуется access-токен');
    }

    let payload: JwtPayload & { scope?: string };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Невалидный или истёкший access-токен');
    }

    if (payload.scope === UPLOAD_TOKEN_SCOPE) {
      throw new UnauthorizedException(
        'Upload-токен нельзя использовать на этом маршруте',
      );
    }

    request.user = payload;
    return true;
  }
}
