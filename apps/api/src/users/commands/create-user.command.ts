import { Command } from '@nestjs/cqrs';
import { User } from '../users.repository';

/** Создаёт пользователя с уже готовым хэшем пароля. */
export class CreateUserCommand extends Command<User> {
  constructor(
    readonly email: string,
    readonly passwordHash: string,
  ) {
    super();
  }
}
