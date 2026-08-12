# CLAUDE.md — apps/api

NestJS бэкенд (TypeScript, Prisma 7, PostgreSQL). Общее — в корневом `CLAUDE.md`; специфика загрузки файлов — `src/files/CLAUDE.md`.

## Ориентиры

- Фичевые модули (`users/`, `auth/`, `meetings/`, `files/`) — каждый на CQRS, регистрируется в `app.module.ts`. Глобальный `prisma/`, общая настройка приложения — `setup-app.ts` (один `ValidationPipe`/CORS для `main.ts` и e2e).
- `src/generated/prisma/` — сгенерированный Prisma Client, **в git не хранится**: после `npm install`/смены схемы нужен `prisma:generate` (входит в `build`).
- Окружение — `.env` / `.env.test` / `.env.example` (в git только два последних); загружает его `src/load-env.ts` — и для `ConfigModule`, и для Prisma CLI (`prisma.config.ts`).
- Линтер: typescript-eslint (`recommendedTypeChecked`) + prettier как eslint-правило; отключено `no-explicit-any`, понижены до warn `no-floating-promises`/`no-unsafe-argument`.

## База данных

- Базы `video_meetings` (dev) и `video_meetings_test` (e2e, создаётся init-скриптом `docker/postgres/init`) — обе в сервисе `db`; у миграций тестовой базы отдельный npm-скрипт.
- Доступ к данным — только через интерфейсы-репозитории (`USERS_REPOSITORY`, `MEETINGS_REPOSITORY`, `FILES_REPOSITORY`), инжектируемые внутри своего модуля: обработчики команд/запросов не зависят от Prisma напрямую.
- Правя `load-env.ts`, сначала прочитай комментарии в нём: там защита от прогона e2e по базе разработки.

## CQRS

- Контроллер без бизнес-логики: разбирает DTO и делает `commandBus.execute(new XCommand(...))`.
- Команды/запросы наследуют типизированные `Command<TResult>`/`Query<TResult>` — тип результата выводится в `execute()`.
- Один обработчик на команду/запрос, помечен `@CommandHandler`/`@QueryHandler` и добавлен в `*_COMMAND_HANDLERS`/`*_QUERY_HANDLERS` (`index.ts` рядом).
- Новая операция = новая пара команда/запрос + обработчик в своём модуле, а не метод в общем сервисе.
- **Модули не импортируют друг друга ради данных** — чужие сущности берутся запросами по шине (`auth` и `meetings` так ходят в `users`); не добавляй `imports: [UsersModule]`. Исключение — `files` → `meetings`: маршруты `meetings/:meetingId/files*` неотделимы от домена встреч и переиспользуют его guard'ы.

## Аутентификация

`JwtAuthGuard` (`auth/guards/`) — единственная точка проверки токена; глобального guard'а нет, новый защищённый контроллер вешает `@UseGuards(JwtAuthGuard)` сам, `@CurrentUser()` работает только после него. Чтобы guard заработал в чужом модуле, тот должен импортировать `AuthModule` **и отдельно** перечислить `JwtAuthGuard` в своих `providers` — причина расписана в `meetings.module.ts`, повторяй этот паттерн.

Токен — JWT HS256, payload `{ sub, email }`. E-mail нормализуется в DTO (trim + lowercase), пароль — bcrypt. `POST /auth/login` отвечает одинаковым `401` и на неверный пароль, и на неизвестный e-mail — не расщепляй эти случаи.

`auth/upload-token.service.ts` выдаёт отдельный короткоживущий scoped-токен для прямой загрузки файла из браузера — `POST /meetings/:meetingId/upload-token` (за `JwtAuthGuard` + `MeetingParticipantGuard`) отдаёт его текущему участнику встречи. Принимает его только `POST /meetings/:meetingId/files`, за `UploadTokenGuard` (`auth/guards/upload-token.guard.ts`): проверяет подпись/`exp`, claim `scope === 'file-upload'` и совпадение claim `meetingId` с `:meetingId` маршрута — в базу не ходит, в отличие от `MeetingParticipantGuard`, которую он там заменяет. `JwtAuthGuard`, в свою очередь, явно отклоняет upload-токен (по claim `scope`) на всех прочих маршрутах — оба подписаны одним секретом, и без этой проверки `JwtAuthGuard` принял бы upload-токен как обычный access-токен. Контекст — `docs/*-scoped-file-upload-token.md`.

## Тесты

Unit-тесты (`*.spec.ts`) лежат рядом с исходником, e2e (`*.e2e-spec.ts`) — в `test/`, поднимают приложение через `setupApp()` и ходят в реальную тестовую базу, очищая таблицы в `beforeEach`.

- e2e идут в один поток (`maxWorkers: 1`): база общая, таблицы связаны по FK. Новый спек, чистящий таблицу с входящими FK (например `users`), обязан чистить сначала зависимые — как `meetings`/`auth` чистят `meetingParticipant`/`meeting` перед `user`, а `files` — `meetingFile` перед ними.
- Спек, пишущий файлы на диск, убирает за собой каталог из `.env.test` (см. `files.e2e-spec.ts`) — он отдельный от dev-volume.
- Два костыля в конфигах jest не убирать (комментариев в JSON не оставить): `moduleNameMapper` `.js` → `.ts` нужен, потому что сгенерированный Prisma Client импортирует файлы с расширением, а `NODE_OPTIONS=--experimental-vm-modules` — потому что иначе падает динамический импорт wasm-компилятора Prisma.
