import { Inject, UnauthorizedException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { compare } from 'bcryptjs';
import { USERS_REPOSITORY } from '../../users/users.repository';
// isolatedModules + emitDecoratorMetadata: типы в декорированной сигнатуре
// нужно импортировать через `import type`
import type { UsersRepository } from '../../users/users.repository';
import { AccessTokenService } from '../access-token.service';
import { AuthResponse } from '../dto/auth-response.dto';
import { LoginUserCommand } from './login-user.command';

/**
 * Хэш заведомо недостижимого пароля: сравниваем с ним, когда пользователь
 * не найден, чтобы время ответа не выдавало существование e-mail.
 */
const DUMMY_PASSWORD_HASH =
  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8.6VfF1p3fJqRQ0dqYyD6bLbCzB5Ie';

const INVALID_CREDENTIALS = 'Неверный e-mail или пароль';

@CommandHandler(LoginUserCommand)
export class LoginUserHandler implements ICommandHandler<LoginUserCommand> {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
    private readonly accessTokens: AccessTokenService,
  ) {}

  async execute({ email, password }: LoginUserCommand): Promise<AuthResponse> {
    const user = await this.users.findByEmail(email);
    const passwordMatches = await compare(
      password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );

    if (!user || !passwordMatches) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    return { accessToken: await this.accessTokens.issue(user) };
  }
}
