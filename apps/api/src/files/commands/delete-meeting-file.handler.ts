import { Inject, NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { FILES_REPOSITORY } from '../files.repository';
// isolatedModules + emitDecoratorMetadata: типы в декорированной сигнатуре
// нужно импортировать через `import type`
import type { FilesRepository } from '../files.repository';
import { FILE_STORAGE } from '../storage/file-storage';
import type { FileStorage } from '../storage/file-storage';
import { DeleteMeetingFileCommand } from './delete-meeting-file.command';

@CommandHandler(DeleteMeetingFileCommand)
export class DeleteMeetingFileHandler implements ICommandHandler<DeleteMeetingFileCommand> {
  constructor(
    @Inject(FILES_REPOSITORY) private readonly files: FilesRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  async execute({
    meetingId,
    fileId,
  }: DeleteMeetingFileCommand): Promise<void> {
    const file = await this.files.findByIdForMeeting(meetingId, fileId);

    if (!file) {
      throw new NotFoundException('Файл не найден');
    }

    // Сначала запись в базе, потом файл на диске: если удаление с диска
    // упадёт, останется просто осиротевший файл (безвредно), а не запись,
    // ссылающаяся на уже удалённый storagePath.
    await this.files.delete(file.id);
    await this.storage.remove(file.storagePath);
  }
}
