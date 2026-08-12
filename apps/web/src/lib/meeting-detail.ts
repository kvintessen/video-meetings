/**
 * Серверные функции-клиенты к `GET /meetings/:meetingId`,
 * `GET /meetings/:meetingId/files` и `DELETE /meetings/:meetingId/files/:fileId`
 * — см. контракт в apps/api/CLAUDE.md, раздел «Встречи и участники (CQRS)»
 * и «Файлы встречи (CQRS)».
 */

import { apiDelete, apiGet, type ApiResult } from './api';

export interface MeetingParticipant {
  userId: string;
  email: string;
}

export interface MeetingDetail {
  id: string;
  title: string;
  organizerId: string;
  /** ISO-строка даты и времени. */
  createdAt: string;
  participants: MeetingParticipant[];
}

export type MeetingFileCategory = 'RECORDING' | 'ATTACHMENT';

export interface MeetingFile {
  id: string;
  meetingId: string;
  uploadedById: string;
  category: MeetingFileCategory;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  /** ISO-строка даты и времени. */
  createdAt: string;
}

export function getMeeting(
  meetingId: string,
  accessToken: string,
): Promise<ApiResult<MeetingDetail>> {
  return apiGet<MeetingDetail>(`/meetings/${meetingId}`, accessToken);
}

export function getMeetingFiles(
  meetingId: string,
  accessToken: string,
): Promise<ApiResult<MeetingFile[]>> {
  return apiGet<MeetingFile[]>(`/meetings/${meetingId}/files`, accessToken);
}

export function deleteMeetingFile(
  meetingId: string,
  fileId: string,
  accessToken: string,
): Promise<ApiResult<void>> {
  return apiDelete(`/meetings/${meetingId}/files/${fileId}`, accessToken);
}
