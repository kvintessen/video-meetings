import { Card, Chip, Separator } from '@heroui/react';
import { Fragment } from 'react';
import { DownloadIcon, FileIcon, VideoIcon } from '@/app/icons';
import type { MeetingFile, MeetingParticipant } from '@/lib/meeting-detail';
import { DeleteFileButton } from './delete-file-button';

interface MeetingFileListProps {
  meetingId: string;
  files: MeetingFile[];
  participants: MeetingParticipant[];
  /** Действие «удалить» показывается только организатору встречи. */
  isOrganizer: boolean;
}

export function MeetingFileList({
  meetingId,
  files,
  participants,
  isOrganizer,
}: MeetingFileListProps) {
  const emailByUserId = new Map(
    participants.map((participant) => [participant.userId, participant.email]),
  );

  return (
    <Card>
      <Card.Header>
        <Card.Title>Файлы встречи</Card.Title>
        <Card.Description>
          {files.length > 0 ? `${files.length} файлов` : 'Файлов пока нет'}
        </Card.Description>
      </Card.Header>
      <Card.Content className="flex flex-col gap-4">
        {files.length === 0 ? (
          <EmptyFilesState />
        ) : (
          files.map((file, index) => (
            <Fragment key={file.id}>
              {index > 0 ? <Separator /> : null}
              <FileRow
                authorEmail={
                  emailByUserId.get(file.uploadedById) ?? 'неизвестный участник'
                }
                file={file}
                isOrganizer={isOrganizer}
                meetingId={meetingId}
              />
            </Fragment>
          ))
        )}
      </Card.Content>
    </Card>
  );
}

function EmptyFilesState() {
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-default text-muted">
        <FileIcon className="size-5" />
      </span>
      <p className="max-w-xs text-sm text-muted">
        Записей и вложений пока нет — они появятся здесь после загрузки.
      </p>
    </div>
  );
}

function FileRow({
  meetingId,
  file,
  authorEmail,
  isOrganizer,
}: {
  meetingId: string;
  file: MeetingFile;
  authorEmail: string;
  isOrganizer: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          {file.category === 'RECORDING' ? (
            <VideoIcon className="size-4" />
          ) : (
            <FileIcon className="size-4" />
          )}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-sm font-medium">
            {file.originalName}
          </span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
            <Chip size="sm">
              {file.category === 'RECORDING' ? 'Запись' : 'Вложение'}
            </Chip>
            <span>{formatFileSize(file.sizeBytes)}</span>
            <span>· {authorEmail}</span>
            <span>· {formatDate(file.createdAt)}</span>
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <a
          aria-label={`Скачать файл ${file.originalName}`}
          className="inline-flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-default hover:text-foreground"
          href={`/meetings/${meetingId}/files/${file.id}`}
        >
          <DownloadIcon className="size-4" />
        </a>
        {isOrganizer ? (
          <DeleteFileButton
            fileId={file.id}
            fileName={file.originalName}
            meetingId={meetingId}
          />
        ) : null}
      </div>
    </div>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} Б`;
  }

  const units = ['КБ', 'МБ', 'ГБ'];
  let value = bytes / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unitIndex]}`;
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('ru', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso));
}
