import { NotFoundException } from '@nestjs/common';
import { MeetingFile, MeetingFileCategory } from '../files.repository';
import { DeleteMeetingFileCommand } from './delete-meeting-file.command';
import { DeleteMeetingFileHandler } from './delete-meeting-file.handler';

describe('DeleteMeetingFileHandler', () => {
  const existingFile: MeetingFile = {
    id: 'file-1',
    meetingId: 'meeting-1',
    uploadedById: 'user-1',
    category: MeetingFileCategory.ATTACHMENT,
    originalName: 'notes.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 1024,
    storagePath: 'generated-name',
    createdAt: new Date(),
  };

  const createHandler = (file: MeetingFile | null) => {
    const files = {
      create: jest.fn(),
      findByIdForMeeting: jest.fn().mockResolvedValue(file),
      findByMeetingId: jest.fn(),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    const storage = {
      remove: jest.fn().mockResolvedValue(undefined),
      createReadStream: jest.fn(),
    };

    const handler = new DeleteMeetingFileHandler(files, storage);

    return { handler, files, storage };
  };

  it('удаляет запись из базы и файл с диска', async () => {
    const { handler, files, storage } = createHandler(existingFile);

    await handler.execute(new DeleteMeetingFileCommand('meeting-1', 'file-1'));

    expect(files.findByIdForMeeting).toHaveBeenCalledWith(
      'meeting-1',
      'file-1',
    );
    expect(files.delete).toHaveBeenCalledWith('file-1');
    expect(storage.remove).toHaveBeenCalledWith('generated-name');
  });

  it('бросает 404, если файла нет или он принадлежит другой встрече', async () => {
    const { handler, files, storage } = createHandler(null);

    await expect(
      handler.execute(new DeleteMeetingFileCommand('meeting-1', 'file-1')),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(files.delete).not.toHaveBeenCalled();
    expect(storage.remove).not.toHaveBeenCalled();
  });
});
