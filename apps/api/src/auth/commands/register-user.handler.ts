import { ConflictException, Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { hash } from 'bcryptjs';
import { USERS_REPOSITORY } from '../../users/users.repository';
// isolatedModules + emitDecoratorMetadata: типы в декорированной сигнатуре
// нужно импортировать через `import type`
import type { UsersRepository } from '../../users/users.repository';
import { AccessTokenService } from '../access-token.service';
import { AuthResponse } from '../dto/auth-response.dto';
import { RegisterUserCommand } from './register-user.command';

const BCRYPT_ROUNDS = 10;

@CommandHandler(RegisterUserCommand)
export class RegisterUserHandler implements ICommandHandler<RegisterUserCommand> {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
    private readonly accessTokens: AccessTokenService,
  ) {}

  async execute({
    email,
    password,
  }: RegisterUserCommand): Promise<AuthResponse> {
    const existing = await this.users.findByEmail(email);

    if (existing) {
      throw new ConflictException('Пользователь с таким e-mail уже существует');
    }

    const user = await this.users.create({
      email,
      passwordHash: await hash(password, BCRYPT_ROUNDS),
    });

    return { accessToken: await this.accessTokens.issue(user) };
  }
}
