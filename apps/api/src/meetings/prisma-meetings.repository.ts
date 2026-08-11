import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateMeetingData,
  Meeting,
  MeetingsRepository,
} from './meetings.repository';

const UNIQUE_CONSTRAINT_VIOLATION = 'P2002';

function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === UNIQUE_CONSTRAINT_VIOLATION
  );
}

const MEETING_INCLUDE = {
  participants: { include: { user: true } },
} satisfies Prisma.MeetingInclude;

type MeetingWithParticipants = Prisma.MeetingGetPayload<{
  include: typeof MEETING_INCLUDE;
}>;

function toDomain(meeting: MeetingWithParticipants): Meeting {
  return {
    id: meeting.id,
    title: meeting.title,
    organizerId: meeting.organizerId,
    createdAt: meeting.createdAt,
    participants: meeting.participants.map((participant) => ({
      userId: participant.userId,
      email: participant.user.email,
      createdAt: participant.createdAt,
    })),
  };
}

@Injectable()
export class PrismaMeetingsRepository implements MeetingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateMeetingData): Promise<Meeting> {
    const meeting = await this.prisma.meeting.create({
      data: {
        title: data.title,
        organizerId: data.organizerId,
        participants: { create: { userId: data.organizerId } },
      },
      include: MEETING_INCLUDE,
    });

    return toDomain(meeting);
  }

  async findById(meetingId: string): Promise<Meeting | null> {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id: meetingId },
      include: MEETING_INCLUDE,
    });

    return meeting ? toDomain(meeting) : null;
  }

  async addParticipant(meetingId: string, userId: string): Promise<Meeting> {
    try {
      await this.prisma.meetingParticipant.create({
        data: { meetingId, userId },
      });
    } catch (error) {
      // Гонка между проверкой участия и вставкой: последнее слово
      // за уникальным индексом [meetingId, userId] в базе.
      if (isUniqueConstraintViolation(error)) {
        throw new ConflictException('Пользователь уже участник встречи');
      }

      throw error;
    }

    const meeting = await this.prisma.meeting.findUniqueOrThrow({
      where: { id: meetingId },
      include: MEETING_INCLUDE,
    });

    return toDomain(meeting);
  }
}
