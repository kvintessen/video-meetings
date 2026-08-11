/**
 * Обращения к NestJS-бэкенду.
 *
 * Запросы уходят только с сервера (server actions, серверные компоненты):
 * `API_URL` указывает на имя сервиса в docker-сети, из браузера оно
 * недоступно, а CORS на бэкенде не включён.
 */

const API_URL = process.env.API_URL ?? 'http://api:3000';

/** Тело ошибки NestJS: и `HttpException`, и `ValidationPipe` (там массив). */
interface ApiErrorBody {
  message?: string | string[];
  error?: string;
}

export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; status: number; message: string };

export async function apiPost<T>(
  path: string,
  body: unknown,
): Promise<ApiResult<T>> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
  } catch {
    // Запрос не дошёл до бэкенда: сервис не поднят или недоступен по сети.
    return {
      ok: false,
      status: 0,
      message: 'Сервис временно недоступен. Попробуйте позже.',
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      message: await readErrorMessage(response),
    };
  }

  return { ok: true, data: (await response.json()) as T };
}

async function readErrorMessage(response: Response): Promise<string> {
  const fallback = `Не удалось выполнить запрос (${response.status})`;

  try {
    const body = (await response.json()) as ApiErrorBody;

    if (Array.isArray(body.message)) {
      return body.message.join('. ') || fallback;
    }

    return body.message ?? body.error ?? fallback;
  } catch {
    return fallback;
  }
}
