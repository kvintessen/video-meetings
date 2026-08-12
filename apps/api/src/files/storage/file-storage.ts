/**
 * Тонкая обёртка над файловой системой — позволяет тестировать обработчики
 * команд модуля files без реального диска (мокая этот интерфейс, а не fs).
 */
export interface FileStorage {
  /** Удаляет файл по storagePath; ошибку логирует, но не бросает наружу. */
  remove(storagePath: string): Promise<void>;
  /** Поток на чтение файла по storagePath — для отдачи содержимого клиенту. */
  createReadStream(storagePath: string): NodeJS.ReadableStream;
}

export const FILE_STORAGE = Symbol('FILE_STORAGE');
