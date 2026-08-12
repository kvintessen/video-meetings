import { Readable } from 'node:stream';

/**
 * Тонкая обёртка над файловой системой — позволяет тестировать обработчики
 * команд модуля files без реального диска (мокая этот интерфейс, а не fs).
 */
export interface FileStorage {
  /** Удаляет файл по storagePath; ошибку логирует, но не бросает наружу. */
  remove(storagePath: string): Promise<void>;
  /**
   * Поток на чтение файла по storagePath — для отдачи содержимого клиенту.
   * Типизирован как node:stream Readable (не NodeJS.ReadableStream) — этого
   * требует конструктор StreamableFile из @nestjs/common.
   */
  createReadStream(storagePath: string): Readable;
}

export const FILE_STORAGE = Symbol('FILE_STORAGE');
