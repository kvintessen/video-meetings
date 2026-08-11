import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { MeetingFileCategory } from './files.repository';

const DEFAULT_STORAGE_DIR = 'storage/meeting-files';
const DEFAULT_MAX_SIZE_BYTES = 500 * 1024 * 1024;

function parseMimeTypeList(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((mimeType) => mimeType.trim())
    .filter(Boolean);
}

/**
 * Конфигурируемые ограничения загрузки файлов встречи (Фаза 2): каталог
 * хранения, максимальный размер и списки допустимых mime-типов по категориям.
 * Источник — переменные окружения (MEETING_FILES_STORAGE_DIR,
 * MEETING_FILE_MAX_SIZE_BYTES, MEETING_FILE_ALLOWED_*_MIME_TYPES).
 */
@Injectable()
export class MeetingFilesConfigService implements OnModuleInit {
  constructor(private readonly config: ConfigService) {}

  /** Абсолютный путь — относительные значения резолвятся от process.cwd(). */
  get storageDir(): string {
    return path.resolve(
      this.config.get<string>('MEETING_FILES_STORAGE_DIR', DEFAULT_STORAGE_DIR),
    );
  }

  get maxSizeBytes(): number {
    return Number(
      this.config.get<string>(
        'MEETING_FILE_MAX_SIZE_BYTES',
        String(DEFAULT_MAX_SIZE_BYTES),
      ),
    );
  }

  getAllowedMimeTypes(category: MeetingFileCategory): string[] {
    const envKey =
      category === MeetingFileCategory.RECORDING
        ? 'MEETING_FILE_ALLOWED_RECORDING_MIME_TYPES'
        : 'MEETING_FILE_ALLOWED_ATTACHMENT_MIME_TYPES';

    return parseMimeTypeList(this.config.get<string>(envKey));
  }

  /** Каталог хранения должен существовать до первой записи multer'ом. */
  async onModuleInit(): Promise<void> {
    await fs.mkdir(this.storageDir, { recursive: true });
  }
}
