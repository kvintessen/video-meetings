export interface MeetingParticipant {
  userId: string;
  email: string;
  createdAt: Date;
}

export interface Meeting {
  id: string;
  title: string;
  organizerId: string;
  createdAt: Date;
  participants: MeetingParticipant[];
}

export interface CreateMeetingData {
  title: string;
  organizerId: string;
}

/**
 * Абстракция над хранилищем встреч: слой CQRS не знает про Prisma.
 * Реализация регистрируется по токену MEETINGS_REPOSITORY.
 */
export interface MeetingsRepository {
  /** Создаёт встречу и сразу добавляет организатора первым участником. */
  create(data: CreateMeetingData): Promise<Meeting>;
  findById(meetingId: string): Promise<Meeting | null>;
  /** Бросает ConflictException, если userId уже участник встречи. */
  addParticipant(meetingId: string, userId: string): Promise<Meeting>;
}

export const MEETINGS_REPOSITORY = Symbol('MEETINGS_REPOSITORY');
