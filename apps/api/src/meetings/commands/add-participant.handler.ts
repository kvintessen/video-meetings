import { Inject, NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler, QueryBus } from '@nestjs/cqrs';
import { FindUserByEmailQuery } from '../../users/queries';
import { MEETINGS_REPOSITORY } from '../meetings.repository';
// isolatedModules + emitDecoratorMetadata: типы в декорированной сигнатуре
// нужно импортировать через `import type`
import type { Meeting, MeetingsRepository } from '../meetings.repository';
import { AddParticipantCommand } from './add-participant.command';

@CommandHandler(AddParticipantCommand)
export class AddParticipantHandler implements ICommandHandler<AddParticipantCommand> {
  constructor(
    private readonly queries: QueryBus,
    @Inject(MEETINGS_REPOSITORY) private readonly meetings: MeetingsRepository,
  ) {}

  async execute({ meetingId, email }: AddParticipantCommand): Promise<Meeting> {
    const user = await this.queries.execute(new FindUserByEmailQuery(email));

    if (!user) {
      throw new NotFoundException('Пользователь с таким e-mail не найден');
    }

    return this.meetings.addParticipant(meetingId, user.id);
  }
}
