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

  async findByIdForMeeting(
    meetingId: string,
    id: string,
  ): Promise<MeetingFile | null> {
    const file = await this.prisma.meetingFile.findFirst({
      where: { id, meetingId },
    });

    return file ? toDomain(file) : null;
  }

  async findByMeetingId(meetingId: string): Promise<MeetingFile[]> {
    const files = await this.prisma.meetingFile.findMany({
      where: { meetingId },
      orderBy: { createdAt: 'asc' },
    });

    return files.map(toDomain);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.meetingFile.delete({ where: { id } });
  }
}
