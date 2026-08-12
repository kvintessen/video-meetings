'use client';

import { AlertDialog, Button, toast } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { TrashIcon } from '@/app/icons';
import { deleteMeetingFileAction } from './actions';

interface DeleteFileButtonProps {
  meetingId: string;
  fileId: string;
  fileName: string;
}

/**
 * Видна только организатору встречи (решение — на уровне вызывающего
 * компонента, см. `meeting-file-list.tsx`). После успешного удаления
 * запускает `router.refresh()`: список файлов приходит из серверного
 * компонента `MeetingPage`, отдельное клиентское состояние списка не нужно.
 */
export function DeleteFileButton({
  meetingId,
  fileId,
  fileName,
}: DeleteFileButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = (close: () => void) => {
    setError(null);
    startTransition(async () => {
      const result = await deleteMeetingFileAction(meetingId, fileId);

      if (result.ok) {
        close();
        toast.success('Файл удалён');
        router.refresh();
        return;
      }

      setError(result.message ?? 'Не удалось удалить файл');
    });
  };

  return (
    <AlertDialog>
      <Button
        isIconOnly
        aria-label={`Удалить файл «${fileName}»`}
        className="text-muted hover:bg-danger-soft hover:text-danger"
        size="sm"
        variant="ghost"
      >
        <TrashIcon className="size-4" />
      </Button>
      <AlertDialog.Backdrop>
        <AlertDialog.Container>
          <AlertDialog.Dialog className="sm:max-w-[400px]">
            {({ close }) => (
              <>
                <AlertDialog.CloseTrigger />
                <AlertDialog.Header>
                  <AlertDialog.Icon status="danger" />
                  <AlertDialog.Heading>Удалить файл?</AlertDialog.Heading>
                </AlertDialog.Header>
                <AlertDialog.Body>
                  <p>
                    Файл «{fileName}» будет удалён без возможности
                    восстановления.
                  </p>
                  {error ? (
                    <p className="mt-2 text-sm text-danger" role="alert">
                      {error}
                    </p>
                  ) : null}
                </AlertDialog.Body>
                <AlertDialog.Footer>
                  <Button
                    isDisabled={isPending}
                    slot="close"
                    variant="tertiary"
                  >
                    Отмена
                  </Button>
                  <Button
                    isPending={isPending}
                    variant="danger"
                    onPress={() => handleConfirm(close)}
                  >
                    Удалить
                  </Button>
                </AlertDialog.Footer>
              </>
            )}
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  );
}
