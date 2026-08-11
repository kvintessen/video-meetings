import { CreateUserHandler } from './create-user.handler';

export { CreateUserCommand } from './create-user.command';

/** Регистрируются в UsersModule как обычные провайдеры. */
export const USERS_COMMAND_HANDLERS = [CreateUserHandler];
