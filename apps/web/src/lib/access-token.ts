import { cookies } from 'next/headers';

/** Имя cookie, в которой лежит JWT, выданный бэкендом. */
export const ACCESS_TOKEN_COOKIE = 'access_token';

/** Должно совпадать с `JWT_EXPIRES_IN` бэкенда (сейчас 1h). */
const ACCESS_TOKEN_MAX_AGE_SECONDS = 60 * 60;

/**
 * Есть ли у посетителя действующая сессия. Валидность токена не проверяет —
 * протухший браузер удаляет сам по `maxAge`. Этого достаточно, чтобы не
 * показывать вошедшему пользователю форму регистрации.
 */
export async function hasAccessToken(): Promise<boolean> {
  const cookieStore = await cookies();

  return cookieStore.has(ACCESS_TOKEN_COOKIE);
}

/**
 * Кладёт access-токен в httpOnly-cookie: клиентский JS его не видит,
 * запросы к API всё равно уходят с сервера.
 */
export async function storeAccessToken(accessToken: string): Promise<void> {
  const cookieStore = await cookies();

  cookieStore.set(ACCESS_TOKEN_COOKIE, accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: ACCESS_TOKEN_MAX_AGE_SECONDS,
  });
}
