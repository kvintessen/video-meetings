import { BadRequestException } from '@nestjs/common';
import { MeetingFile, MeetingFileCategory } from '../files.repository';
import { UploadMeetingFileCommand } from './upload-meeting-file.command';
import { UploadMeetingFileHandler } from './upload-meeting-file.handler';

describe('UploadMeetingFileHandler', () => {
  const baseFile = {
    originalName: 'notes.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 1024,
    storagePath: 'generated-name',
  };

  const savedFile: MeetingFile = {
    id: 'file-1',
    meetingId: 'meeting-1',
    uploadedById: 'user-1',
    category: MeetingFileCategory.ATTACHMENT,
    originalName: baseFile.originalName,
    mimeType: baseFile.mimeType,
    sizeBytes: baseFile.sizeBytes,
    storagePath: baseFile.storagePath,
    createdAt: new Date(),
  };

  const createHandler = (allowedMimeTypes: string[]) => {
    const files = {
      create: jest.fn().mockResolvedValue(savedFile),
      findByIdForMeeting: jest.fn(),
      findByMeetingId: jest.fn(),
    };
    const storage = {
      remove: jest.fn().mockResolvedValue(undefined),
      createReadStream: jest.fn(),
    };
    const filesConfig = {
      getAllowedMimeTypes: jest.fn(() => allowedMimeTypes),
    };

    const handler = new UploadMeetingFileHandler(
      files,
      storage,
      filesConfig as never,
    );

    return { handler, files, storage, filesConfig };
  };

  it('сохраняет метаданные, если mime-тип допустим для категории', async () => {
    const { handler, files, storage } = createHandler(['application/pdf']);

    const result = await handler.execute(
      new UploadMeetingFileCommand(
        'meeting-1',
        'user-1',
        MeetingFileCategory.ATTACHMENT,
        baseFile,
      ),
    );

    expect(result).toBe(savedFile);
    expect(files.create).toHaveBeenCalledWith({
      meetingId: 'meeting-1',
      uploadedById: 'user-1',
      category: MeetingFileCategory.ATTACHMENT,
      originalName: baseFile.originalName,
      mimeType: baseFile.mimeType,
      sizeBytes: baseFile.sizeBytes,
      storagePath: baseFile.storagePath,
    });
    expect(storage.remove).not.toHaveBeenCalled();
  });

  it('удаляет файл с диска и бросает 400, если mime-тип не в списке для категории', async () => {
    const { handler, files, storage } = createHandler(['video/mp4']);

    await expect(
      handler.execute(
        new UploadMeetingFileCommand(
          'meeting-1',
          'user-1',
          MeetingFileCategory.ATTACHMENT,
          baseFile,
        ),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(storage.remove).toHaveBeenCalledWith(baseFile.storagePath);
    expect(files.create).not.toHaveBeenCalled();
  });

  it('запрашивает список допустимых mime-типов по переданной категории', async () => {
    const { handler, filesConfig } = createHandler(['audio/mpeg']);

    await handler.execute(
      new UploadMeetingFileCommand(
        'meeting-1',
        'user-1',
        MeetingFileCategory.RECORDING,
        { ...baseFile, mimeType: 'audio/mpeg' },
      ),
    );

    expect(filesConfig.getAllowedMimeTypes).toHaveBeenCalledWith(
      MeetingFileCategory.RECORDING,
    );
  });
});
