export enum MeetingFileCategory {
  RECORDING = 'RECORDING',
  ATTACHMENT = 'ATTACHMENT',
}

export interface MeetingFile {
  id: string;
  meetingId: string;
  uploadedById: string;
  category: MeetingFileCategory;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  /** Внутреннее имя файла на диске — никогда не отдаётся наружу через API. */
  storagePath: string;
  createdAt: Date;
}

export interface CreateMeetingFileData {
  meetingId: string;
  uploadedById: string;
  category: MeetingFileCategory;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
}

/**
 * Абстракция над хранилищем метаданных файлов встречи: слой CQRS не знает
 * про Prisma. Реализация регистрируется по токену FILES_REPOSITORY.
 */
export interface FilesRepository {
  create(data: CreateMeetingFileData): Promise<MeetingFile>;
  findById(id: string): Promise<MeetingFile | null>;
  /** Отсортировано по дате загрузки (createdAt) по возрастанию. */
  findByMeetingId(meetingId: string): Promise<MeetingFile[]>;
}

export const FILES_REPOSITORY = Symbol('FILES_REPOSITORY');
