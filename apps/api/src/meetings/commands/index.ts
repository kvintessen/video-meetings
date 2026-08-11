import { AddParticipantHandler } from './add-participant.handler';
import { CreateMeetingHandler } from './create-meeting.handler';

export { AddParticipantCommand } from './add-participant.command';
export { CreateMeetingCommand } from './create-meeting.command';

/** Регистрируются в MeetingsModule как обычные провайдеры. */
export const MEETINGS_COMMAND_HANDLERS = [
  CreateMeetingHandler,
  AddParticipantHandler,
];
