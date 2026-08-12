'use server';

import { getAccessToken } from '@/lib/access-token';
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
