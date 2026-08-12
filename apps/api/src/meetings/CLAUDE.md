# CLAUDE.md — apps/api/src/meetings

Встречи: создание, участники, выдача upload-токена для загрузки файлов. Общее — `apps/api/CLAUDE.md`.

## Guard'ы

- `MeetingParticipantGuard` (`guards/`) ставится **вторым после `JwtAuthGuard`** на маршрутах с `:meetingId`: `404`, если встречи нет, `403`, если пользователь не участник.
- `MeetingOrganizerGuard` — ownership-guard, используется **вместо** участника (не вместе: организатор всегда участник) там, где действие доступно только владельцу встречи.
- Оба guard'а и `MEETINGS_REPOSITORY` экспортируются из `MeetingsModule` и переиспользуются `files`-модулем для маршрутов `meetings/:meetingId/files*` (см. `apps/api/src/files/CLAUDE.md`) — новый модуль, которому нужны эти guard'ы, импортирует `MeetingsModule`, а не копирует их.
- `JwtAuthGuard` объявлен в `AuthModule`; чтобы он заработал здесь, `MeetingsModule` импортирует `AuthModule` и отдельно перечисляет `JwtAuthGuard` (и `UploadTokenService`) в своих `providers` — причина расписана в `meetings.module.ts`, повторяй этот паттерн в новых модулях, которым нужен доступ к чужим guard'ам.

## Данные

- `MEETINGS_REPOSITORY` — единственная точка доступа к Prisma для встреч; обработчики команд/запросов не ходят в `PrismaService` напрямую.
- Пользователь по e-mail для `AddParticipant` ищется через `FindUserByEmailQuery` по общей шине CQRS (обработчик — в `UsersModule`), а не через `imports: [UsersModule]` — модули не импортируют друг друга ради данных (см. `apps/api/CLAUDE.md`, раздел CQRS).
