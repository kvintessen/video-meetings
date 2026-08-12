import { Query } from '@nestjs/cqrs';
import { Readable } from 'node:stream';
import { MeetingFile } from '../files.repository';

export interface MeetingFileContent {
  file: MeetingFile;
  stream: Readable;
}

/**
 * Стримит содержимое сохранённого файла встречи. Обработчик бросает 404,
 * если файла с таким id нет или он принадлежит другой встрече, — guard
 * участия проверяет только участие в :meetingId из пути, не то, что
 * :fileId действительно относится к этой встрече. Репозиторий скопирован по
 * (meetingId, id) на уровне запроса к БД, а не проверкой meetingId после
 * findById — так эта защита не зависит от того, что обработчик не забудет
 * сравнение (важно для DeleteMeetingFile в Фазе 4, которому нужна та же
 * проверка).
 */
export class GetMeetingFileContentQuery extends Query<MeetingFileContent> {
  constructor(
    readonly meetingId: string,
    readonly fileId: string,
  ) {
    super();
  }
}
