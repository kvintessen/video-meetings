import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { USERS_COMMAND_HANDLERS } from './commands';
import { PrismaUsersRepository } from './prisma-users.repository';
import { USERS_QUERY_HANDLERS } from './queries';
import { USERS_REPOSITORY } from './users.repository';

@Module({
  imports: [CqrsModule],
  providers: [
    {
      provide: USERS_REPOSITORY,
      useClass: PrismaUsersRepository,
    },
    ...USERS_COMMAND_HANDLERS,
    ...USERS_QUERY_HANDLERS,
  ],
  exports: [USERS_REPOSITORY],
})
export class UsersModule {}
