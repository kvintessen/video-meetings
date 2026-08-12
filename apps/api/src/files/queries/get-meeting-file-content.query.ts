import { Query } from '@nestjs/cqrs';
import { MeetingFile } from '../files.repository';

export interface MeetingFileContent {
  file: MeetingFile;
  stream: NodeJS.ReadableStream;
}

/**
 * Стримит содержимое сохранённого файла встречи. Обработчик бросает 404,
 * если файла с таким id нет или он принадлежит другой встрече, — guard
 * участия проверяет только участие в :meetingId из пути, не то, что
 * :fileId действительно относится к этой встрече.
 */
export class GetMeetingFileContentQuery extends Query<MeetingFileContent> {
  constructor(
    readonly meetingId: string,
    readonly fileId: string,
  ) {
    super();
  }
}
