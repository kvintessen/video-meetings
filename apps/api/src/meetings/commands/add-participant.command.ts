import { Command } from '@nestjs/cqrs';
import { Meeting } from '../meetings.repository';

/** Добавляет в встречу пользователя, найденного по e-mail. */
export class AddParticipantCommand extends Command<Meeting> {
  constructor(
    readonly meetingId: string,
    readonly email: string,
  ) {
    super();
  }
}
