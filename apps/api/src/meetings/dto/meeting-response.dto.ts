import { Meeting } from '../meetings.repository';

export interface ParticipantResponse {
  userId: string;
  email: string;
}

export interface MeetingResponse {
  id: string;
  title: string;
  organizerId: string;
  createdAt: Date;
  participants: ParticipantResponse[];
}

export function toMeetingResponse(meeting: Meeting): MeetingResponse {
  return {
    id: meeting.id,
    title: meeting.title,
    organizerId: meeting.organizerId,
    createdAt: meeting.createdAt,
    participants: meeting.participants.map((participant) => ({
      userId: participant.userId,
      email: participant.email,
    })),
  };
}
