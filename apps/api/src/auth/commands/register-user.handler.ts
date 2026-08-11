import { ConflictException } from '@nestjs/common';
import {
  CommandBus,
  CommandHandler,
  ICommandHandler,
  QueryBus,
} from '@nestjs/cqrs';
import { hash } from 'bcryptjs';
import { CreateUserCommand } from '../../users/commands';
import { FindUserByEmailQuery } from '../../users/queries';
import { AccessTokenService } from '../access-token.service';
import { AuthResponse } from '../dto/auth-response.dto';
import { RegisterUserCommand } from './register-user.command';

const BCRYPT_ROUNDS = 10;

@CommandHandler(RegisterUserCommand)
export class RegisterUserHandler implements ICommandHandler<RegisterUserCommand> {
  constructor(
    private readonly queries: QueryBus,
    private readonly commands: CommandBus,
    private readonly accessTokens: AccessTokenService,
  ) {}

  async execute({
    email,
    password,
  }: RegisterUserCommand): Promise<AuthResponse> {
    const existing = await this.queries.execute(
      new FindUserByEmailQuery(email),
    );

    if (existing) {
      throw new ConflictException('Пользователь с таким e-mail уже существует');
    }

    const user = await this.commands.execute(
      new CreateUserCommand(email, await hash(password, BCRYPT_ROUNDS)),
    );

    return { accessToken: await this.accessTokens.issue(user) };
  }
}
