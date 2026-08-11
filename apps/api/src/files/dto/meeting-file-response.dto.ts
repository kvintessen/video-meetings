import { MeetingFile, MeetingFileCategory } from '../files.repository';

export interface MeetingFileResponse {
  id: string;
  meetingId: string;
  uploadedById: string;
  category: MeetingFileCategory;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
}

// storagePath намеренно не отдаётся наружу — внутренний путь на диске.
export function toMeetingFileResponse(file: MeetingFile): MeetingFileResponse {
  return {
    id: file.id,
    meetingId: file.meetingId,
    uploadedById: file.uploadedById,
    category: file.category,
    originalName: file.originalName,
    mimeType: file.mimeType,
    sizeBytes: file.sizeBytes,
    createdAt: file.createdAt,
  };
}
