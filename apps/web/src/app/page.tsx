import { Button, Card, Chip, Link, Separator } from '@heroui/react';
import { Fragment } from 'react';
import { getSession } from '@/lib/access-token';
import { getMockMeetingsSummary, type Meeting } from '@/lib/meetings';
import { GuestCallToActions } from './guest-cta';
import {
  CalendarIcon,
  LogOutIcon,
  PlusIcon,
  UsersIcon,
  VideoIcon,
} from './icons';
import { logoutAction } from './logout-action';
import { ThemeSwitch } from './theme-switch';

export default async function Home() {
  const session = await getSession();

  return session ? <AuthenticatedHome email={session.email} /> : <GuestHome />;
}

function GuestHome() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <Card.Header>
          <Card.Title>Video Meetings</Card.Title>
          <Card.Description>
            Видеовстречи в браузере — без установки приложений.
          </Card.Description>
        </Card.Header>
        <Card.Content className="flex flex-col items-start gap-3">
          <Chip color="accent">HeroUI v3</Chip>
          <p className="text-sm text-muted">
            Нет аккаунта? <Link href="/auth/register">Зарегистрируйтесь</Link> —
            нужны только e-mail и пароль.
          </p>
        </Card.Content>
        <Card.Footer className="flex-wrap gap-2">
          <GuestCallToActions />
          <ThemeSwitch />
        </Card.Footer>
      </Card>
    </main>
  );
}

function AuthenticatedHome({ email }: { email: string }) {
  const { total, latest } = getMockMeetingsSummary();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 p-4 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <VideoIcon className="size-5" />
          </span>
          <span className="text-lg font-semibold tracking-tight whitespace-nowrap">
            Video Meetings
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeSwitch />
          <form action={logoutAction}>
            <Button type="submit" variant="ghost">
              <LogOutIcon className="size-4" />
              Выйти
            </Button>
          </form>
        </div>
      </header>

      <section className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          С возвращением, <span className="text-accent">{email}</span>
        </h1>
        <p className="text-sm text-muted">
          Всего встреч в вашем аккаунте: {total}
        </p>
      </section>

      <Card>
        <Card.Header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Card.Title>Последние встречи</Card.Title>
            <Card.Description>
              {latest.length > 0
                ? `${latest.length} из ${total}`
                : 'Пока ничего нет'}
            </Card.Description>
          </div>
          <Button variant="primary">
            <PlusIcon className="size-4" />
            Создать встречу
          </Button>
        </Card.Header>
        <Card.Content className="flex flex-col gap-4">
          {latest.length === 0 ? (
            <p className="text-sm text-muted">
              Встреч пока нет — создайте первую.
            </p>
          ) : (
            latest.map((meeting, index) => (
              <Fragment key={meeting.id}>
                {index > 0 ? <Separator /> : null}
                <MeetingRow meeting={meeting} />
              </Fragment>
            ))
          )}
        </Card.Content>
      </Card>
    </main>
  );
}

function MeetingRow({ meeting }: { meeting: Meeting }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          <VideoIcon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium">{meeting.title}</span>
          <span className="flex items-center gap-1 text-xs text-muted">
            <CalendarIcon className="size-3.5" />
            {formatMeetingDate(meeting.startsAt)}
          </span>
        </div>
      </div>
      <Chip className="shrink-0">
        <UsersIcon className="size-3" />
        <Chip.Label>{meeting.participantsCount}</Chip.Label>
      </Chip>
    </div>
  );
}

function formatMeetingDate(startsAt: string): string {
  return new Intl.DateTimeFormat('ru', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(startsAt));
}
