import { Command } from '@nestjs/cqrs';

/**
 * Удаляет файл встречи: запись в базе и файл на диске. Проверка, что
 * вызывающий — организатор встречи, происходит на уровне guard'а
 * (MeetingOrganizerGuard) до выполнения команды — сам обработчик её не
 * повторяет.
 */
export class DeleteMeetingFileCommand extends Command<void> {
  constructor(
    readonly meetingId: string,
    readonly fileId: string,
  ) {
    super();
  }
}
