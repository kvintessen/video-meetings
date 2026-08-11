import { Query } from '@nestjs/cqrs';
import { User } from '../users.repository';

/** Ищет пользователя по e-mail, ничего не создаёт. */
export class FindUserByEmailQuery extends Query<User | null> {
  constructor(readonly email: string) {
    super();
  }
}
