import { Command } from '@nestjs/cqrs';
import { AuthResponse } from '../dto/auth-response.dto';

/** Проверяет учётные данные существующего пользователя, никого не создаёт. */
export class LoginUserCommand extends Command<AuthResponse> {
  constructor(
    readonly email: string,
    readonly password: string,
  ) {
    super();
  }
}
