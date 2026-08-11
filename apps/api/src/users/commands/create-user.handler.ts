import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { USERS_REPOSITORY } from '../users.repository';
// isolatedModules + emitDecoratorMetadata: типы в декорированной сигнатуре
// нужно импортировать через `import type`
import type { User, UsersRepository } from '../users.repository';
import { CreateUserCommand } from './create-user.command';

@CommandHandler(CreateUserCommand)
export class CreateUserHandler implements ICommandHandler<CreateUserCommand> {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
  ) {}

  execute({ email, passwordHash }: CreateUserCommand): Promise<User> {
    return this.users.create({ email, passwordHash });
  }
}
