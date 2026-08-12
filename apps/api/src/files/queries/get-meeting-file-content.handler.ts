import { Inject, NotFoundException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { FILES_REPOSITORY } from '../files.repository';
// isolatedModules + emitDecoratorMetadata: типы в декорированной сигнатуре
// нужно импортировать через `import type`
import type { FilesRepository } from '../files.repository';
import { FILE_STORAGE } from '../storage/file-storage';
import type { FileStorage } from '../storage/file-storage';
import {
  GetMeetingFileContentQuery,
  MeetingFileContent,
} from './get-meeting-file-content.query';

@QueryHandler(GetMeetingFileContentQuery)
export class GetMeetingFileContentHandler implements IQueryHandler<GetMeetingFileContentQuery> {
  constructor(
    @Inject(FILES_REPOSITORY) private readonly files: FilesRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  async execute({
    meetingId,
    fileId,
  }: GetMeetingFileContentQuery): Promise<MeetingFileContent> {
    const file = await this.files.findById(fileId);

    if (!file || file.meetingId !== meetingId) {
      throw new NotFoundException('Файл не найден');
    }

    return { file, stream: this.storage.createReadStream(file.storagePath) };
  }
}
