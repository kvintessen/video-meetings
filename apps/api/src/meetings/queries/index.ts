import { GetMeetingHandler } from './get-meeting.handler';

export { GetMeetingQuery } from './get-meeting.query';

/** Регистрируются в MeetingsModule как обычные провайдеры. */
export const MEETINGS_QUERY_HANDLERS = [GetMeetingHandler];
