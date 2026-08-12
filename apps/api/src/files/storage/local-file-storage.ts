import { Injectable, Logger } from '@nestjs/common';
import { createReadStream, promises as fs } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { MeetingFilesConfigService } from '../meeting-files.config';
import { FileStorage } from './file-storage';

@Injectable()
export class LocalFileStorage implements FileStorage {
  private readonly logger = new Logger(LocalFileStorage.name);

  constructor(private readonly filesConfig: MeetingFilesConfigService) {}

  async remove(storagePath: string): Promise<void> {
    try {
      await fs.unlink(path.join(this.filesConfig.storageDir, storagePath));
    } catch (error) {
      // Best-effort очистка (например, отклонённый по mime-типу файл) — не
      // должна превращать понятную 400-ошибку валидации в 500.
      this.logger.warn(
        `Не удалось удалить файл ${storagePath}: ${String(error)}`,
      );
    }
  }

  createReadStream(storagePath: string): Readable {
    return createReadStream(
      path.join(this.filesConfig.storageDir, storagePath),
    );
  }
}
