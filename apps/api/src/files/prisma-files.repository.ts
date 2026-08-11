import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateMeetingFileData,
  FilesRepository,
  MeetingFile,
  MeetingFileCategory,
} from './files.repository';

type PrismaMeetingFile = Prisma.MeetingFileGetPayload<Record<string, never>>;

function toDomain(file: PrismaMeetingFile): MeetingFile {
  return {
    id: file.id,
    meetingId: file.meetingId,
    uploadedById: file.uploadedById,
    // Значения enum совпадают строково с Prisma — только доменный тип другой.
    category: file.category as unknown as MeetingFileCategory,
    originalName: file.originalName,
    mimeType: file.mimeType,
    sizeBytes: file.sizeBytes,
    storagePath: file.storagePath,
    createdAt: file.createdAt,
  };
}

@Injectable()
export class PrismaFilesRepository implements FilesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateMeetingFileData): Promise<MeetingFile> {
    const file = await this.prisma.meetingFile.create({ data });

    return toDomain(file);
  }
}
