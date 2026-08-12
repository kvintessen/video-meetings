import { GetMeetingFileContentHandler } from './get-meeting-file-content.handler';
import { ListMeetingFilesHandler } from './list-meeting-files.handler';

export { ListMeetingFilesQuery } from './list-meeting-files.query';
export { GetMeetingFileContentQuery } from './get-meeting-file-content.query';
export type { MeetingFileContent } from './get-meeting-file-content.query';

/** Регистрируются в FilesModule как обычные провайдеры. */
export const FILES_QUERY_HANDLERS = [
  ListMeetingFilesHandler,
  GetMeetingFileContentHandler,
];
