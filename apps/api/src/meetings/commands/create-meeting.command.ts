import { Command } from '@nestjs/cqrs';
import { Meeting } from '../meetings.repository';

/** Создаёт встречу; организатор сразу становится первым участником. */
export class CreateMeetingCommand extends Command<Meeting> {
  constructor(
    readonly title: string,
    readonly organizerId: string,
  ) {
    super();
  }
}
