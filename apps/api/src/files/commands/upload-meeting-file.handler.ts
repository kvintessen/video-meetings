import { BadRequestException, Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { FILES_REPOSITORY } from '../files.repository';
// isolatedModules + emitDecoratorMetadata: типы в декорированной сигнатуре
// нужно импортировать через `import type`
import type { FilesRepository, MeetingFile } from '../files.repository';
import { MeetingFilesConfigService } from '../meeting-files.config';
import { FILE_STORAGE } from '../storage/file-storage';
import type { FileStorage } from '../storage/file-storage';
import { UploadMeetingFileCommand } from './upload-meeting-file.command';

@CommandHandler(UploadMeetingFileCommand)
export class UploadMeetingFileHandler implements ICommandHandler<UploadMeetingFileCommand> {
  constructor(
    @Inject(FILES_REPOSITORY) private readonly files: FilesRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    private readonly filesConfig: MeetingFilesConfigService,
  ) {}

  async execute({
    meetingId,
    uploadedById,
    category,
    file,
  }: UploadMeetingFileCommand): Promise<MeetingFile> {
    const allowedMimeTypes = this.filesConfig.getAllowedMimeTypes(category);

    // Лимит размера проверяет multer (limits.fileSize рвёт поток, не дожидаясь
    // полной записи), а mime-тип — здесь: файл к этому моменту уже на диске,
    // поэтому отклонённый удаляем сами. Проверяется заявленный клиентом
    // Content-Type, а не содержимое файла.
    if (!allowedMimeTypes.includes(file.mimeType)) {
      await this.storage.remove(file.storagePath);
      throw new BadRequestException(
        `Недопустимый тип файла для категории ${category}: ${file.mimeType}`,
      );
    }

    return this.files.create({
      meetingId,
      uploadedById,
      category,
      originalName: file.originalName,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
      storagePath: file.storagePath,
    });
  }
}
