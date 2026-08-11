import { UnauthorizedException } from '@nestjs/common';
import { CommandHandler, ICommandHandler, QueryBus } from '@nestjs/cqrs';
import { compare } from 'bcryptjs';
import { FindUserByEmailQuery } from '../../users/queries';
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
    private readonly queries: QueryBus,
    private readonly accessTokens: AccessTokenService,
  ) {}

  async execute({ email, password }: LoginUserCommand): Promise<AuthResponse> {
    const user = await this.queries.execute(new FindUserByEmailQuery(email));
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
