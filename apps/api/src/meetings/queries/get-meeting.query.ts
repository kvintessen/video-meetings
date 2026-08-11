import { Query } from '@nestjs/cqrs';
import { Meeting } from '../meetings.repository';

/** Возвращает встречу со списком участников; null, если не найдена. */
export class GetMeetingQuery extends Query<Meeting | null> {
  constructor(readonly meetingId: string) {
    super();
  }
}
