/**
 * Обращения к NestJS-бэкенду.
 *
 * Запросы уходят только с сервера (server actions, серверные компоненты):
 * `API_URL` указывает на имя сервиса в docker-сети, из браузера оно
 * недоступно, а CORS на бэкенде не включён.
 */

import { HTTP_STATUS_NO_CONTENT } from './http-status';

const API_URL = process.env.API_URL ?? 'http://api:3000';

/** Тело ошибки NestJS: и `HttpException`, и `ValidationPipe` (там массив). */
interface ApiErrorBody {
  message?: string | string[];
  error?: string;
}

export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; status: number; message: string };

/** Абсолютный URL бэкенда — для запросов в обход `apiPost`/`apiGet`/`apiDelete` (стриминг файлов). */
export function apiUrl(path: string): string {
  return `${API_URL}${path}`;
}

interface RequestOptions {
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  /** `Authorization: Bearer <accessToken>` — не нужен только `/auth/*`. */
  accessToken?: string;
  body?: unknown;
}

async function request<T>({
  method,
  path,
  accessToken,
  body,
}: RequestOptions): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  let response: Response;

  try {
    response = await fetch(apiUrl(path), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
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

  // 204 No Content (например, DELETE) — нет тела для разбора.
  if (response.status === HTTP_STATUS_NO_CONTENT) {
    return { ok: true, data: undefined as T };
  }

  return { ok: true, data: (await response.json()) as T };
}

export function apiPost<T>(
  path: string,
  body: unknown,
  accessToken?: string,
): Promise<ApiResult<T>> {
  return request<T>({ method: 'POST', path, body, accessToken });
}

export function apiGet<T>(
  path: string,
  accessToken: string,
): Promise<ApiResult<T>> {
  return request<T>({ method: 'GET', path, accessToken });
}

export function apiDelete(
  path: string,
  accessToken: string,
): Promise<ApiResult<void>> {
  return request<void>({ method: 'DELETE', path, accessToken });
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
