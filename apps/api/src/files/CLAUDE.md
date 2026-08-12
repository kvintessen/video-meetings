# CLAUDE.md — apps/api/src/files

Файлы встреч: маршруты `meetings/:meetingId/files*`. Общее по бэкенду — `apps/api/CLAUDE.md`.

## Guard'ы

- `MeetingParticipantGuard` (`meetings/guards/`) ставится **вторым после `JwtAuthGuard`** на `GET`-маршрутах с `:meetingId`: `404`, если встречи нет, `403`, если пользователь не участник.
- `MeetingOrganizerGuard` — ownership-guard, используется **вместо** участника (не вместе: организатор всегда участник) там, где действие доступно только владельцу (`DELETE`).
- `POST` (загрузка) — исключение: вместо `JwtAuthGuard` + `MeetingParticipantGuard` стоит `UploadTokenGuard` (`auth/guards/`), принимающий только scoped upload-токен (см. `apps/api/src/auth/CLAUDE.md`). В базу он не ходит, поэтому существование встречи здесь не проверяется — маршрут недостижим без валидного токена, а токен нельзя получить для несуществующей/чужой встречи (`POST /meetings/:meetingId/upload-token`).
- Guard'ы проверяют только участие/владение `:meetingId` из пути, но не связь `:fileId` со встречей — поэтому обработчики ищут файл через `findByIdForMeeting` и отдают `404` для файла из чужой встречи.

## Загрузка

- Размер и mime-тип проверяются намеренно в разных местах: лимит — в `multer` (рвёт поток до полной записи, `MulterError` → `413`), mime-тип — в `UploadMeetingFileHandler` (файл уже на диске, при отклонении удаляется через `FileStorage`). Заявленный `Content-Type` — то, что положил клиент, а не проверка содержимого.
- `MeetingFileInterceptor` — не обёртка над `FileInterceptor`; почему так и почему `category` проверяется до multer, написано в самом интерсепторе.
- `storagePath` — UUID без расширения, никогда не отдаётся через API. Абсолютный путь всегда собирается как `storageDir` + `storagePath` и не хранится в БД целиком, чтобы каталог можно было переносить.
- Переменные окружения (`MEETING_FILES_STORAGE_DIR`, лимит размера, списки разрешённых mime-типов) — в `.env.example` и `docker-compose.yml`; читаются через `MeetingFilesConfigService`. В Docker каталог хранения — volume поверх рабочего дерева, иначе бинарники писались бы на хост.
- `FILE_STORAGE` (`storage/`) — тонкая обёртка над `fs`, чтобы unit-тесты обходились без диска.

## Тесты

- `files.e2e-spec.ts` пишет файлы на реальный диск — убирает за собой каталог из `.env.test` в конце прогона, он отдельный от dev-volume.
