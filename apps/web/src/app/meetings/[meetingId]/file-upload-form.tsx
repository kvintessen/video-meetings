'use client';

import {
  Alert,
  Card,
  Label,
  ProgressBar,
  Radio,
  RadioGroup,
  toast,
} from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { UploadIcon } from '@/app/icons';
import {
  getClientFileIssue,
  isLikelyUnsupportedType,
  MEETING_FILE_ALLOWED_MIME_TYPES,
  uploadMeetingFile,
} from '@/lib/meeting-file-upload';
import type { MeetingFileCategory } from '@/lib/meeting-detail';
import { getUploadTokenAction } from './actions';

interface FileUploadFormProps {
  meetingId: string;
}

type DragState = 'idle' | 'over-valid' | 'over-invalid';

/**
 * Область drag-and-drop с fallback-диалогом выбора файла: клик или Enter/Space
 * по области открывают системный диалог, drop использует тот же путь
 * загрузки, что и выбор через диалог (`handleFile`). После успешной загрузки
 * обновляет список файлов на странице через `router.refresh()` — тот же
 * паттерн, что у `delete-file-button.tsx`.
 */
export function FileUploadForm({ meetingId }: FileUploadFormProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  const [category, setCategory] = useState<MeetingFileCategory>('ATTACHMENT');
  const [dragState, setDragState] = useState<DragState>('idle');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const openDialog = () => {
    if (!uploading) {
      inputRef.current?.click();
    }
  };

  const handleFile = async (file: File) => {
    setError(null);

    const clientIssue = getClientFileIssue(file, category);

    if (clientIssue) {
      setError(clientIssue);
      return;
    }

    setUploading(true);
    setProgress(0);
    setFileName(file.name);

    // Запрашиваем токен непосредственно перед загрузкой, а не держим его
    // пропом со страницы — он короткоживущий (см.
    // docs/research-scoped-file-upload-token.md).
    const tokenResult = await getUploadTokenAction(meetingId);

    if (!tokenResult.ok) {
      setUploading(false);
      setError(tokenResult.message);
      return;
    }

    uploadMeetingFile({
      meetingId,
      category,
      file,
      uploadToken: tokenResult.uploadToken,
      onProgress: setProgress,
    })
      .then((result) => {
        setUploading(false);

        if (result.ok) {
          toast.success(`Файл «${file.name}» загружен`);
          router.refresh();
          return;
        }

        setError(result.message);
      })
      .catch(() => {
        setUploading(false);
        setError('Сервис временно недоступен. Попробуйте позже.');
      });
  };

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();

    if (uploading) {
      return;
    }

    dragCounter.current += 1;
    setDragState(dragStateForItems(event.dataTransfer.items, category));
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    // Без preventDefault браузер не разрешит drop на этом элементе.
    event.preventDefault();
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragCounter.current = Math.max(0, dragCounter.current - 1);

    if (dragCounter.current === 0) {
      setDragState('idle');
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragCounter.current = 0;
    setDragState('idle');

    if (uploading) {
      return;
    }

    const file = event.dataTransfer.files[0];

    if (file) {
      handleFile(file);
    }
  };

  return (
    <Card>
      <Card.Header>
        <Card.Title>Загрузить файл</Card.Title>
        <Card.Description>
          Запись встречи или вложение — перетащите файл в область ниже или
          выберите через диалог.
        </Card.Description>
      </Card.Header>
      <Card.Content className="flex flex-col gap-4">
        <RadioGroup
          isDisabled={uploading}
          orientation="horizontal"
          value={category}
          onChange={(value) => setCategory(value as MeetingFileCategory)}
        >
          <Label className="sr-only">Категория файла</Label>
          <Radio value="ATTACHMENT">
            <Radio.Content>
              <Radio.Control>
                <Radio.Indicator />
              </Radio.Control>
              Вложение
            </Radio.Content>
          </Radio>
          <Radio value="RECORDING">
            <Radio.Content>
              <Radio.Control>
                <Radio.Indicator />
              </Radio.Control>
              Запись
            </Radio.Content>
          </Radio>
        </RadioGroup>

        <div
          aria-disabled={uploading}
          aria-label="Загрузить файл: перетащите сюда или нажмите, чтобы выбрать"
          className={dropzoneClassName(dragState, uploading)}
          role="button"
          tabIndex={uploading ? -1 : 0}
          onClick={openDialog}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              openDialog();
            }
          }}
        >
          <input
            ref={inputRef}
            accept={MEETING_FILE_ALLOWED_MIME_TYPES[category].join(',')}
            className="sr-only"
            disabled={uploading}
            tabIndex={-1}
            type="file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              // Сбрасываем value: без этого повторный выбор того же файла
              // не вызовет onChange.
              event.target.value = '';

              if (file) {
                handleFile(file);
              }
            }}
          />

          {uploading ? (
            <ProgressBar aria-label="Прогресс загрузки" value={progress}>
              <Label className="truncate">{fileName}</Label>
              <ProgressBar.Output />
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>
          ) : (
            <div className="flex flex-col items-center gap-2 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-accent-soft text-accent">
                <UploadIcon className="size-5" />
              </span>
              <p className="text-sm font-medium">
                Перетащите файл сюда или нажмите, чтобы выбрать
              </p>
              <p className="text-xs text-muted">
                {dragState === 'over-invalid'
                  ? 'Похоже, этот тип файла не поддерживается для выбранной категории'
                  : 'До 500 МБ'}
              </p>
            </div>
          )}
        </div>

        {error ? (
          <Alert status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>Не удалось загрузить файл</Alert.Title>
              <Alert.Description>{error}</Alert.Description>
            </Alert.Content>
          </Alert>
        ) : null}
      </Card.Content>
    </Card>
  );
}

function dragStateForItems(
  items: DataTransferItemList,
  category: MeetingFileCategory,
): DragState {
  const dragged = Array.from(items).filter((item) => item.kind === 'file');

  if (dragged.length === 0) {
    return 'idle';
  }

  const hasUnsupported = dragged.some(
    (item) => item.type && isLikelyUnsupportedType(item.type, category),
  );

  return hasUnsupported ? 'over-invalid' : 'over-valid';
}

function dropzoneClassName(dragState: DragState, uploading: boolean): string {
  const base =
    'flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/40';

  if (uploading) {
    return `${base} cursor-default border-border bg-default/40`;
  }

  if (dragState === 'over-invalid') {
    return `${base} border-danger bg-danger-soft`;
  }

  if (dragState === 'over-valid') {
    return `${base} border-accent bg-accent-soft`;
  }

  return `${base} border-border hover:border-accent/60 hover:bg-default/60`;
}
