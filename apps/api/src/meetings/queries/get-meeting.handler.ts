import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { MEETINGS_REPOSITORY } from '../meetings.repository';
// isolatedModules + emitDecoratorMetadata: типы в декорированной сигнатуре
// нужно импортировать через `import type`
import type { Meeting, MeetingsRepository } from '../meetings.repository';
import { GetMeetingQuery } from './get-meeting.query';

@QueryHandler(GetMeetingQuery)
export class GetMeetingHandler implements IQueryHandler<GetMeetingQuery> {
  constructor(
    @Inject(MEETINGS_REPOSITORY) private readonly meetings: MeetingsRepository,
  ) {}

  execute({ meetingId }: GetMeetingQuery): Promise<Meeting | null> {
    return this.meetings.findById(meetingId);
  }
}
