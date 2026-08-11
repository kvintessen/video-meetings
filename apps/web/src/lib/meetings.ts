/**
 * Заглушка: функционала встреч ещё нет, поэтому данные для главной страницы
 * захардкожены здесь. Даты считаются от текущего момента, чтобы список
 * выглядел правдоподобно независимо от того, когда его открывают.
 */

export interface Meeting {
  id: string;
  title: string;
  /** ISO-строка даты и времени начала встречи. */
  startsAt: string;
  participantsCount: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * DAY_MS).toISOString();
}

const MOCK_MEETINGS: Meeting[] = [
  {
    id: '1',
    title: 'Синк по продукту',
    startsAt: daysFromNow(-1),
    participantsCount: 5,
  },
  {
    id: '2',
    title: 'Созвон с дизайнерами',
    startsAt: daysFromNow(-2),
    participantsCount: 3,
  },
  {
    id: '3',
    title: 'Ретро спринта',
    startsAt: daysFromNow(-4),
    participantsCount: 7,
  },
  {
    id: '4',
    title: 'Демо для заказчика',
    startsAt: daysFromNow(-6),
    participantsCount: 4,
  },
  {
    id: '5',
    title: 'Планирование спринта',
    startsAt: daysFromNow(-9),
    participantsCount: 6,
  },
  {
    id: '6',
    title: 'Собеседование',
    startsAt: daysFromNow(-11),
    participantsCount: 2,
  },
  {
    id: '7',
    title: 'Еженедельный статус',
    startsAt: daysFromNow(-13),
    participantsCount: 8,
  },
];

export interface MeetingsSummary {
  total: number;
  /** Три самые недавние встречи, от новой к старой. */
  latest: Meeting[];
}

export function getMockMeetingsSummary(): MeetingsSummary {
  const sorted = [...MOCK_MEETINGS].sort((a, b) =>
    b.startsAt.localeCompare(a.startsAt),
  );

  return { total: MOCK_MEETINGS.length, latest: sorted.slice(0, 3) };
}
