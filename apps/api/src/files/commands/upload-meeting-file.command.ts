import { Command } from '@nestjs/cqrs';
import { MeetingFile, MeetingFileCategory } from '../files.repository';

export interface UploadedFileData {
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  /** Имя, под которым файл уже сохранён на диске (см. MeetingFileInterceptor). */
  storagePath: string;
}

/**
 * Проверяет mime-тип файла против списка, допустимого для category, и
 * сохраняет метаданные. Файл на диск к этому моменту уже записан
 * интерцептором — при недопустимом mime-типе команда удаляет его.
 */
export class UploadMeetingFileCommand extends Command<MeetingFile> {
  constructor(
    readonly meetingId: string,
    readonly uploadedById: string,
    readonly category: MeetingFileCategory,
    readonly file: UploadedFileData,
  ) {
    super();
  }
}
