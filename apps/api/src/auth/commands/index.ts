import { LoginUserHandler } from './login-user.handler';
import { RegisterUserHandler } from './register-user.handler';

export { LoginUserCommand } from './login-user.command';
export { RegisterUserCommand } from './register-user.command';

/** Регистрируются в AuthModule как обычные провайдеры. */
export const AUTH_COMMAND_HANDLERS = [RegisterUserHandler, LoginUserHandler];
