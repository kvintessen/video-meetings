import { FindUserByEmailHandler } from './find-user-by-email.handler';

export { FindUserByEmailQuery } from './find-user-by-email.query';

/** Регистрируются в UsersModule как обычные провайдеры. */
export const USERS_QUERY_HANDLERS = [FindUserByEmailHandler];
