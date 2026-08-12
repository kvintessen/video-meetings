import { Card, Link } from '@heroui/react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ArrowLeftIcon, VideoIcon } from '@/app/icons';
import { ThemeSwitch } from '@/app/theme-switch';
import { getAccessToken, getSession } from '@/lib/access-token';
import { formatDate } from '@/lib/format';
import {
  HTTP_STATUS_FORBIDDEN,
  HTTP_STATUS_NOT_FOUND,
  HTTP_STATUS_UNAUTHORIZED,
} from '@/lib/http-status';
import { getMeeting, getMeetingFiles } from '@/lib/meeting-detail';
import { FileUploadForm } from './file-upload-form';
import { MeetingFileList } from './meeting-file-list';

export const metadata: Metadata = {
  title: 'Встреча — Video Meetings',
};

interface MeetingPageProps {
  params: Promise<{ meetingId: string }>;
}

export default async function MeetingPage({ params }: MeetingPageProps) {
  const { meetingId } = await params;
  const accessToken = await getAccessToken();

  if (!accessToken) {
    redirect('/auth/login');
  }

  // Оба запроса независимы (общий только meetingId) и защищены одним и тем
  // же guard'ом на бэкенде — гоняем их параллельно, а не дожидаемся meeting
  // перед files: успешный путь (частый) не платит суммой двух round-trip'ов,
  // а цена на неуспешном (редком) — один лишний запрос.
  const [meetingResult, filesResult] = await Promise.all([
    getMeeting(meetingId, accessToken),
    getMeetingFiles(meetingId, accessToken),
  ]);

  if (!meetingResult.ok) {
    if (meetingResult.status === HTTP_STATUS_UNAUTHORIZED) {
      redirect('/auth/login');
    }

    return (
      <MeetingErrorState
        message={meetingResult.message}
        status={meetingResult.status}
      />
    );
  }

  if (!filesResult.ok) {
    if (filesResult.status === HTTP_STATUS_UNAUTHORIZED) {
      redirect('/auth/login');
    }

    return (
      <MeetingErrorState
        message={filesResult.message}
        status={filesResult.status}
      />
    );
  }

  const meeting = meetingResult.data;
  const session = await getSession();
  const isOrganizer = session?.userId === meeting.organizerId;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 p-4 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Link
          className="flex items-center gap-2 text-sm text-muted hover:text-foreground"
          href="/"
        >
          <ArrowLeftIcon className="size-4" />
          На главную
        </Link>
        <ThemeSwitch />
      </header>

      <section className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <VideoIcon className="size-5" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {meeting.title}
          </h1>
        </div>
        <p className="text-sm text-muted">
          Участников: {meeting.participants.length} · создана{' '}
          {formatDate(meeting.createdAt)}
        </p>
      </section>

      <FileUploadForm accessToken={accessToken} meetingId={meetingId} />

      <MeetingFileList
        files={filesResult.data}
        isOrganizer={isOrganizer}
        meetingId={meetingId}
        participants={meeting.participants}
      />
    </main>
  );
}

function MeetingErrorState({
  status,
  message,
}: {
  status: number;
  message: string;
}) {
  const { title, description } = getErrorCopy(status, message);

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <Card.Header>
          <Card.Title>{title}</Card.Title>
          <Card.Description>{description}</Card.Description>
        </Card.Header>
        <Card.Footer>
          <Link href="/">На главную</Link>
        </Card.Footer>
      </Card>
    </main>
  );
}

function getErrorCopy(
  status: number,
  message: string,
): { title: string; description: string } {
  if (status === HTTP_STATUS_FORBIDDEN) {
    return {
      title: 'Нет доступа',
      description: 'Вы не участник этой встречи.',
    };
  }

  if (status === HTTP_STATUS_NOT_FOUND) {
    return {
      title: 'Встреча не найдена',
      description: 'Проверьте ссылку или уточните её у организатора встречи.',
    };
  }

  return { title: 'Не удалось загрузить встречу', description: message };
}
