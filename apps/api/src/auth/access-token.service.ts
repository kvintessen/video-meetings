import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
// isolatedModules + emitDecoratorMetadata: типы в декорированной сигнатуре
// нужно импортировать через `import type`
import type { User } from '../users/users.repository';
import { JwtPayload } from './dto/auth-response.dto';

/**
 * Выдача access-токена — общий шаг всех команд авторизации.
 * Обработчики команд не знают про JWT, только про этот сервис.
 */
@Injectable()
export class AccessTokenService {
  constructor(private readonly jwt: JwtService) {}

  issue(user: User): Promise<string> {
    const payload: JwtPayload = { sub: user.id, email: user.email };

    return this.jwt.signAsync(payload);
  }
}
