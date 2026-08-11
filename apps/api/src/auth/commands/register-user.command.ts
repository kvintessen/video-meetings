import { Command } from '@nestjs/cqrs';
import { AuthResponse } from '../dto/auth-response.dto';

/** Регистрирует пользователя и сразу выдаёт ему access-токен. */
export class RegisterUserCommand extends Command<AuthResponse> {
  constructor(
    readonly email: string,
    readonly password: string,
  ) {
    super();
  }
}
