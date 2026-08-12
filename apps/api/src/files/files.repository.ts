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
  /**
   * Ищет файл сразу скопировано по (meetingId, id) на уровне запроса к БД —
   * не через findById + сравнение meetingId в вызывающем коде: иначе защиту
   * от IDOR (:fileId чужой встречи) пришлось бы переносить в каждый новый
   * обработчик вручную и не забыть про неё (см. DeleteMeetingFile в Фазе 4).
   */
  findByIdForMeeting(
    meetingId: string,
    id: string,
  ): Promise<MeetingFile | null>;
  /** Отсортировано по дате загрузки (createdAt) по возрастанию. */
  findByMeetingId(meetingId: string): Promise<MeetingFile[]>;
  delete(id: string): Promise<void>;
}

export const FILES_REPOSITORY = Symbol('FILES_REPOSITORY');
