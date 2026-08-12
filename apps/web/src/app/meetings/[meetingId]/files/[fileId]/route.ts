import { NextResponse } from 'next/server';
import { getAccessToken } from '@/lib/access-token';
import { apiUrl } from '@/lib/api';
import {
  HTTP_STATUS_BAD_GATEWAY,
  HTTP_STATUS_UNAUTHORIZED,
} from '@/lib/http-status';

/**
 * Прокси между браузером и `GET /meetings/:meetingId/files/:fileId` бэкенда:
 * бэкенд вызывается только с сервера (см. apps/web/CLAUDE.md, «Работа с
 * API»), а браузеру нужен обычный `href`, по которому скачивается файл, —
 * отдельный серверный компонент здесь не подходит, так как он не может
 * стримить бинарное тело ответа с заголовками `Content-Type`/
 * `Content-Disposition` в HTTP-ответ браузеру.
 */

interface RouteContext {
  params: Promise<{ meetingId: string; fileId: string }>;
}

export async function GET(
  request: Request,
  { params }: RouteContext,
): Promise<NextResponse> {
  const { meetingId, fileId } = await params;
  const accessToken = await getAccessToken();
  const loginUrl = new URL('/auth/login', requestOrigin(request));

  // Ссылка на скачивание — обычный <a href>, полная навигация браузера в
  // обход redirect-логики page.tsx: сессия истекает, пока страница открыта
  // (JWT живёт 1 час), и без явного redirect здесь пользователь увидел бы
  // сырой JSON вместо формы входа — как и на любой другой неавторизованной
  // странице приложения.
  if (!accessToken) {
    return NextResponse.redirect(loginUrl);
  }

  let upstream: Response;

  try {
    upstream = await fetch(apiUrl(`/meetings/${meetingId}/files/${fileId}`), {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json(
      { message: 'Сервис временно недоступен. Попробуйте позже.' },
      { status: HTTP_STATUS_BAD_GATEWAY },
    );
  }

  if (upstream.status === HTTP_STATUS_UNAUTHORIZED) {
    return NextResponse.redirect(loginUrl);
  }

  if (!upstream.ok || !upstream.body) {
    let message = 'Не удалось скачать файл';

    try {
      message =
        ((await upstream.json()) as { message?: string }).message ?? message;
    } catch {
      // Тело ошибки не JSON — оставляем сообщение по умолчанию.
    }

    return NextResponse.json(
      { message },
      { status: upstream.status || HTTP_STATUS_BAD_GATEWAY },
    );
  }

  const headers = new Headers();

  for (const name of [
    'content-type',
    'content-disposition',
    'content-length',
  ]) {
    const value = upstream.headers.get(name);

    if (value) {
      headers.set(name, value);
    }
  }

  return new NextResponse(upstream.body, { headers });
}

/**
 * `request.url` в dev-режиме отражает адрес, на котором слушает сервер
 * (`next dev -H 0.0.0.0`, см. `Dockerfile.dev`), а не `Host`, который прислал
 * браузер, — редирект на `new URL('/auth/login', request.url)` увёл бы на
 * `0.0.0.0:3000`, недостижимый снаружи контейнера. Заголовок `Host`
 * (`X-Forwarded-Proto` — на случай TLS-терминирующего прокси перед Next)
 * отражает то, на что реально смотрит браузер.
 */
function requestOrigin(request: Request): string {
  const host = request.headers.get('host');

  if (!host) {
    return new URL(request.url).origin;
  }

  const protocol = request.headers.get('x-forwarded-proto') ?? 'http';

  return `${protocol}://${host}`;
}
