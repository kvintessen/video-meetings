import { MeetingFile, MeetingFileCategory } from '../files.repository';
import { ListMeetingFilesHandler } from './list-meeting-files.handler';
import { ListMeetingFilesQuery } from './list-meeting-files.query';

describe('ListMeetingFilesHandler', () => {
  const savedFiles: MeetingFile[] = [
    {
      id: 'file-1',
      meetingId: 'meeting-1',
      uploadedById: 'user-1',
      category: MeetingFileCategory.ATTACHMENT,
      originalName: 'notes.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1024,
      storagePath: 'generated-1',
      createdAt: new Date(),
    },
  ];

  it('возвращает файлы встречи из репозитория', async () => {
    const files = {
      create: jest.fn(),
      findByIdForMeeting: jest.fn(),
      findByMeetingId: jest.fn().mockResolvedValue(savedFiles),
    };
    const handler = new ListMeetingFilesHandler(files);

    const result = await handler.execute(
      new ListMeetingFilesQuery('meeting-1'),
    );

    expect(result).toBe(savedFiles);
    expect(files.findByMeetingId).toHaveBeenCalledWith('meeting-1');
  });
});
