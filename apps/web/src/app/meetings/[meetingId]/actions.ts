'use server';

import { getAccessToken } from '@/lib/access-token';
import { apiPost } from '@/lib/api';
import { deleteMeetingFile } from '@/lib/meeting-detail';

export interface DeleteMeetingFileResult {
  ok: boolean;
  message?: string;
}

export async function deleteMeetingFileAction(
  meetingId: string,
  fileId: string,
): Promise<DeleteMeetingFileResult> {
  const accessToken = await getAccessToken();

  if (!accessToken) {
    return { ok: false, message: 'Сессия истекла. Войдите снова.' };
  }

  const result = await deleteMeetingFile(meetingId, fileId, accessToken);

  return result.ok ? { ok: true } : { ok: false, message: result.message };
}

export type GetUploadTokenResult =
  { ok: true; uploadToken: string } | { ok: false; message: string };

/**
 * Вызывается напрямую перед стартом загрузки (не пропом из `page.tsx`) —
 * upload-токен короткоживущий, см. `docs/research-scoped-file-upload-token.md`.
 */
export async function getUploadTokenAction(
  meetingId: string,
): Promise<GetUploadTokenResult> {
  const accessToken = await getAccessToken();

  if (!accessToken) {
    return { ok: false, message: 'Сессия истекла. Войдите снова.' };
  }

  const result = await apiPost<{ uploadToken: string; expiresAt: string }>(
    `/meetings/${meetingId}/upload-token`,
    undefined,
    accessToken,
  );

  return result.ok
    ? { ok: true, uploadToken: result.data.uploadToken }
    : { ok: false, message: result.message };
}
