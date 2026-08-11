import { UploadMeetingFileHandler } from './upload-meeting-file.handler';

export { UploadMeetingFileCommand } from './upload-meeting-file.command';
export type { UploadedFileData } from './upload-meeting-file.command';

/** Регистрируются в FilesModule как обычные провайдеры. */
export const FILES_COMMAND_HANDLERS = [UploadMeetingFileHandler];
