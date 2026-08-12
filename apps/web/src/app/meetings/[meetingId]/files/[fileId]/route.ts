import { NextResponse } from 'next/server';
import { getAccessToken } from '@/lib/access-token';
import { apiUrl } from '@/lib/api';

/**
 * Прокси между браузером и `GET /meetings/:meetingId/files/:fileId` бэкенда:
 * бэкенд вызывается только с сервера (см. apps/web/CLAUDE.md, «Работа с
 * API»), а браузеру нужен обычный `href`, по которому скачивается файл, —
 * отдельный серверный компонент здесь не подходит, так как он не может
 * стримить бинарное тело ответа с заголовками `Content-Type`/
 * `Content-Disposition` в HTTP-ответ браузеру.
 */
const HTTP_STATUS_UNAUTHORIZED = 401;
const HTTP_STATUS_BAD_GATEWAY = 502;

interface RouteContext {
  params: Promise<{ meetingId: string; fileId: string }>;
}

export async function GET(
  _request: Request,
  { params }: RouteContext,
): Promise<NextResponse> {
  const { meetingId, fileId } = await params;
  const accessToken = await getAccessToken();

  if (!accessToken) {
    return NextResponse.json(
      { message: 'Требуется вход' },
      { status: HTTP_STATUS_UNAUTHORIZED },
    );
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
