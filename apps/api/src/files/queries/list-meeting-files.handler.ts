import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { FILES_REPOSITORY } from '../files.repository';
// isolatedModules + emitDecoratorMetadata: типы в декорированной сигнатуре
// нужно импортировать через `import type`
import type { FilesRepository, MeetingFile } from '../files.repository';
import { ListMeetingFilesQuery } from './list-meeting-files.query';

@QueryHandler(ListMeetingFilesQuery)
export class ListMeetingFilesHandler implements IQueryHandler<ListMeetingFilesQuery> {
  constructor(
    @Inject(FILES_REPOSITORY) private readonly files: FilesRepository,
  ) {}

  execute({ meetingId }: ListMeetingFilesQuery): Promise<MeetingFile[]> {
    return this.files.findByMeetingId(meetingId);
  }
}
