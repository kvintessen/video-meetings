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

/** Удаляет cookie с access-токеном — выход из аккаунта. */
export async function clearAccessToken(): Promise<void> {
  const cookieStore = await cookies();

  cookieStore.delete(ACCESS_TOKEN_COOKIE);
}

/**
 * Сырой access-токен для запросов к защищённым маршрутам бэкенда
 * (`Authorization: Bearer <token>`) — в отличие от `getSession()`, не
 * разбирает payload.
 */
export async function getAccessToken(): Promise<string | null> {
  const cookieStore = await cookies();

  return cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ?? null;
}

export interface Session {
  /** id пользователя (JWT `sub`) — для сравнения с `Meeting.organizerId`. */
  userId: string;
  email: string;
}

/**
 * Текущая сессия для отображения (например, e-mail в приветствии на главной)
 * и для сравнений на клиенте (например, организатор ли текущий пользователь
 * встречи). Читает payload JWT из cookie, но не проверяет подпись — токен
 * кладёт только наш собственный сервер (см. `storeAccessToken`), а
 * авторизацию запросов к бэкенду всё равно проверяет он сам. Как и
 * `hasAccessToken`, этого достаточно для UI и не заменяет серверную проверку.
 */
export async function getSession(): Promise<Session | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;

  if (!token) {
    return null;
  }

  return decodeJwtPayload(token);
}

function decodeJwtPayload(token: string): Session | null {
  const payloadSegment = token.split('.')[1];

  if (!payloadSegment) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(payloadSegment, 'base64url').toString('utf8'),
    ) as { sub?: unknown; email?: unknown };

    return typeof payload.sub === 'string' && typeof payload.email === 'string'
      ? { userId: payload.sub, email: payload.email }
      : null;
  } catch {
    return null;
  }
}
