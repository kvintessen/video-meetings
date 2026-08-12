import { Query } from '@nestjs/cqrs';
import { MeetingFile } from '../files.repository';

/** Список файлов встречи, отсортированный по дате загрузки. */
export class ListMeetingFilesQuery extends Query<MeetingFile[]> {
  constructor(readonly meetingId: string) {
    super();
  }
}
