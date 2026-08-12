/**
 * Загрузка файла встречи прямым запросом браузер→API (не через server
 * action): только так можно отслеживать прогресс загрузки — `fetch`/server
 * actions его не отдают, а `XMLHttpRequest` — отдаёт через `upload.onprogress`.
 * CORS для этого уже настроен на бэкенде (`CORS_ORIGIN`, см. apps/api/CLAUDE.md).
 *
 * `NEXT_PUBLIC_API_URL` — адрес бэкенда, доступный из браузера (порт хоста,
 * а не имя docker-сервиса, см. `NEXT_PUBLIC_API_URL` в корневом
 * `docker-compose.yml`); в отличие от `API_URL` в `src/lib/api.ts`, который
 * используется только для серверных запросов.
 */

import type { MeetingFile, MeetingFileCategory } from './meeting-detail';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

/**
 * Дублирует ограничения бэкенда (`MEETING_FILE_MAX_SIZE_BYTES`,
 * `MEETING_FILE_ALLOWED_*_MIME_TYPES` в `docker-compose.yml`/`.env.example`,
 * см. apps/api/CLAUDE.md) — только для подсказки в UI до отправки запроса,
 * не замена серверной проверки: она делается по фактическому содержимому
 * запроса и остаётся источником истины.
 */
export const MEETING_FILE_MAX_SIZE_BYTES = 524_288_000;

export const MEETING_FILE_ALLOWED_MIME_TYPES: Record<
  MeetingFileCategory,
  string[]
> = {
  RECORDING: [
    'audio/mpeg',
    'audio/wav',
    'audio/webm',
    'video/mp4',
    'video/webm',
    'video/quicktime',
  ],
  ATTACHMENT: [
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/gif',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
  ],
};

/**
 * Похоже ли, что файл пройдёт проверку бэкенда — по данным, доступным до
 * отправки. `file.type` браузер определяет по расширению/сигнатуре и может
 * не знать вовсе (пустая строка) — тогда решение оставляем бэкенду, а не
 * блокируем отправку ложноположительно.
 */
export function getClientFileIssue(
  file: File,
  category: MeetingFileCategory,
): string | null {
  if (file.size > MEETING_FILE_MAX_SIZE_BYTES) {
    return `Файл больше ${formatMaxSize()} — уменьшите размер или выберите другой файл.`;
  }

  if (
    file.type &&
    !MEETING_FILE_ALLOWED_MIME_TYPES[category].includes(file.type)
  ) {
    return `Формат «${file.type}» не поддерживается для категории «${categoryLabel(category)}».`;
  }

  return null;
}

/** То же, что `getClientFileIssue`, но по одному mime-типу — для реакции на drag-over. */
export function isLikelyUnsupportedType(
  mimeType: string,
  category: MeetingFileCategory,
): boolean {
  return (
    mimeType !== '' &&
    !MEETING_FILE_ALLOWED_MIME_TYPES[category].includes(mimeType)
  );
}

export function categoryLabel(category: MeetingFileCategory): string {
  return category === 'RECORDING' ? 'Запись' : 'Вложение';
}

function formatMaxSize(): string {
  return `${Math.round(MEETING_FILE_MAX_SIZE_BYTES / (1024 * 1024))} МБ`;
}

export type UploadMeetingFileResult =
  { ok: true; data: MeetingFile } | { ok: false; message: string };

interface UploadMeetingFileOptions {
  meetingId: string;
  category: MeetingFileCategory;
  file: File;
  uploadToken: string;
  onProgress: (percent: number) => void;
  signal?: AbortSignal;
}

/** Тело ошибки NestJS — см. тот же формат в `src/lib/api.ts`. */
interface ApiErrorBody {
  message?: string | string[];
  error?: string;
}

export function uploadMeetingFile({
  meetingId,
  category,
  file,
  uploadToken,
  onProgress,
  signal,
}: UploadMeetingFileOptions): Promise<UploadMeetingFileResult> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append('file', file);

    xhr.open(
      'POST',
      `${API_URL}/meetings/${meetingId}/files?category=${category}`,
    );
    xhr.setRequestHeader('Authorization', `Bearer ${uploadToken}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({
          ok: true,
          data: JSON.parse(xhr.responseText) as MeetingFile,
        });
        return;
      }

      resolve({ ok: false, message: parseErrorMessage(xhr) });
    };

    xhr.onerror = () => {
      resolve({
        ok: false,
        message: 'Сервис временно недоступен. Попробуйте позже.',
      });
    };

    xhr.onabort = () => {
      resolve({ ok: false, message: 'Загрузка отменена.' });
    };

    signal?.addEventListener('abort', () => xhr.abort());

    xhr.send(formData);
  });
}

function parseErrorMessage(xhr: XMLHttpRequest): string {
  const fallback = `Не удалось загрузить файл (${xhr.status})`;

  try {
    const body = JSON.parse(xhr.responseText) as ApiErrorBody;

    if (Array.isArray(body.message)) {
      return body.message.join('. ') || fallback;
    }

    return body.message ?? body.error ?? fallback;
  } catch {
    return fallback;
  }
}
