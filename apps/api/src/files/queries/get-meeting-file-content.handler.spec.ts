import { NotFoundException } from '@nestjs/common';
import { MeetingFile, MeetingFileCategory } from '../files.repository';
import { GetMeetingFileContentHandler } from './get-meeting-file-content.handler';
import { GetMeetingFileContentQuery } from './get-meeting-file-content.query';

describe('GetMeetingFileContentHandler', () => {
  const savedFile: MeetingFile = {
    id: 'file-1',
    meetingId: 'meeting-1',
    uploadedById: 'user-1',
    category: MeetingFileCategory.ATTACHMENT,
    originalName: 'notes.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 1024,
    storagePath: 'generated-1',
    createdAt: new Date(),
  };

  const createHandler = (foundFile: MeetingFile | null) => {
    const stream = {};
    const files = { findById: jest.fn().mockResolvedValue(foundFile) };
    const storage = { createReadStream: jest.fn().mockReturnValue(stream) };

    const handler = new GetMeetingFileContentHandler(files, storage);

    return { handler, files, storage, stream };
  };

  it('возвращает файл и поток на чтение, если файл принадлежит встрече', async () => {
    const { handler, storage, stream } = createHandler(savedFile);

    const result = await handler.execute(
      new GetMeetingFileContentQuery('meeting-1', 'file-1'),
    );

    expect(result).toEqual({ file: savedFile, stream });
    expect(storage.createReadStream).toHaveBeenCalledWith(
      savedFile.storagePath,
    );
  });

  it('бросает 404, если файла с таким id нет', async () => {
    const { handler } = createHandler(null);

    await expect(
      handler.execute(new GetMeetingFileContentQuery('meeting-1', 'file-1')),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('бросает 404, если файл принадлежит другой встрече', async () => {
    const { handler } = createHandler(savedFile);

    await expect(
      handler.execute(new GetMeetingFileContentQuery('meeting-2', 'file-1')),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
