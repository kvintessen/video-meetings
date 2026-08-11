import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { JwtPayload } from '../dto/auth-response.dto';

export interface AuthenticatedRequest extends Request {
  user: JwtPayload;
}

function extractBearerToken(request: Request): string | undefined {
  const [type, token] = (request.headers.authorization ?? '').split(' ');

  return type === 'Bearer' ? token : undefined;
}

/** Проверяет JWT из заголовка Authorization и кладёт payload в request.user. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(request);

    if (!token) {
      throw new UnauthorizedException('Требуется access-токен');
    }

    try {
      request.user = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Невалидный или истёкший access-токен');
    }

    return true;
  }
}
