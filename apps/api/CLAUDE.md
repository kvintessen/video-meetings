# CLAUDE.md — apps/api

NestJS бэкенд (TypeScript). Часть монорепозитория — общие сведения (Docker, скиллы, соглашения) см. в корневом `CLAUDE.md`.

## Ориентиры

- `src/` — `main.ts`, `setup-app.ts` (общая настройка `ValidationPipe`/CORS для `main.ts` и e2e), `load-env.ts`, `app.module.ts`, глобальный `prisma/` и фичевые модули `users/`, `auth/`, `meetings/`, `files/` (каждый — CQRS, см. ниже).
- `src/generated/prisma/` — сгенерированный Prisma Client, **в git не хранится**.
- `prisma/` — `schema.prisma` + миграции; `prisma.config.ts` — конфиг CLI (окружение через `load-env.ts`).
- `test/` — e2e (`*.e2e-spec.ts`, `jest-e2e.json`); unit-тесты `*.spec.ts` лежат рядом с исходником.
- Окружение — `.env` / `.env.test` / `.env.example` (в git только последние два).

## Команды

Только внутри контейнера: `docker compose exec api npm run <скрипт>` (или `docker compose run --rm api ...`, если сервис не поднят). Полный список — в `apps/api/package.json`; неочевидное:

```bash
npm run start:dev              # nest start --watch — основной режим разработки
npm run build                  # prisma generate + nest build
npm run prisma:generate        # клиент в src/generated/prisma
npm run prisma:migrate         # migrate dev (создать/применить миграцию на dev-базе)
npm run prisma:migrate:test    # миграции тестовой базы (NODE_ENV=test)
npm run test                   # jest (unit)
npm run test:e2e               # миграции тестовой базы + jest --config ./test/jest-e2e.json
```

## Соглашения

- Каждая фича — свой модуль, зарегистрированный в `app.module.ts` (или в модуле, импортируемом туда).
- Линтер: typescript-eslint (`recommendedTypeChecked`) + prettier как eslint-правило. Отключено `@typescript-eslint/no-explicit-any`, понижены до warn `no-floating-promises`/`no-unsafe-argument`.
- `dist/` — билд-артефакт, не редактировать вручную.
- CORS включён в `setup-app.ts`, источник — `CORS_ORIGIN` (по умолчанию `http://localhost:3000`): это адрес web **в браузере пользователя**, не docker-имя сервиса `web`. `credentials: true` — задел на будущие браузерные запросы с cookie/`Authorization`.

## База данных и Prisma

- Prisma 7, генератор `prisma-client`, `moduleFormat = "cjs"` (Nest собирается в CommonJS). Клиент не в git: после `npm install`/смены схемы нужен `prisma:generate` (входит в `build`).
- Prisma 7 работает через driver adapter — `PrismaService` создаёт клиент с `PrismaPg` и `DATABASE_URL`.
- Prisma CLI не читает `.env` сам: переменные грузит `prisma.config.ts` через `src/load-env.ts` — при `NODE_ENV=test` берётся `.env.test`, иначе `.env`. Тот же порядок у `ConfigModule`.
- **Не убирай `override: true`** в тестовой ветке `load-env.ts`: docker-compose передаёт `api` `DATABASE_URL` от dev-базы, а dotenv по умолчанию не перетирает уже заданные переменные — без override e2e пойдут в базу разработки и вычистят её. Грузится только `.env.test` (список путей в режиме override отдал бы приоритет обычному `.env`), плюс проверка, что база называется `*_test`.
- Базы `video_meetings` (dev) и `video_meetings_test` (e2e, создаётся init-скриптом `docker/postgres/init`) — обе в сервисе `db`.
- Доступ к данным — только через интерфейсы-репозитории (`USERS_REPOSITORY`, `MEETINGS_REPOSITORY`, `FILES_REPOSITORY`), инжектируемые внутри своего модуля: обработчики команд/запросов не зависят от Prisma напрямую.
- `storagePath` у `MeetingFile` — внутреннее имя файла на диске, никогда не отдаётся через API.

## Тесты

- e2e поднимают приложение через `setupApp()` (тот же `ValidationPipe`, что и в `main.ts`) и ходят в реальную тестовую базу, очищая таблицы в `beforeEach`.
- `test/setup-env.ts` (`setupFiles`) отрабатывает до импорта `AppModule` и принудительно ставит `NODE_ENV=test` — сам jest делает это только если переменная пустая, а из docker-compose приходит `NODE_ENV=development`.
- В конфигах jest есть `moduleNameMapper` `.js` → `.ts` (сгенерированный клиент импортирует файлы с расширением `.js`); `test:e2e` идёт с `NODE_OPTIONS=--experimental-vm-modules` — иначе падает динамический импорт wasm-компилятора Prisma.
- `maxWorkers: 1` в `jest-e2e.json`: все e2e ходят в одну базу, таблицы связаны по FK — параллельные воркеры ловят гонки на одних и тех же строках. Новый `*.e2e-spec.ts`, чистящий таблицу с входящими FK (например `users`), обязан чистить сначала зависимые — как `meetings`/`auth` чистят `meetingParticipant`/`meeting` перед `user`, а `files` — `meetingFile` перед ними.
- `files.e2e-spec.ts` в `afterAll` чистит весь каталог `MEETING_FILES_STORAGE_DIR` — путь из `.env.test` отдельный от dev-volume, файлы разработки не затрагиваются.

## CQRS

Все фичевые модули построены на `@nestjs/cqrs`. Правила:

- Контроллер без бизнес-логики: разбирает DTO и делает `commandBus.execute(new XCommand(...))`.
- Команды/запросы наследуют типизированные `Command<TResult>`/`Query<TResult>` — тип результата выводится в `execute()`.
- Один обработчик на команду/запрос, помечен `@CommandHandler`/`@QueryHandler` и добавлен в `*_COMMAND_HANDLERS`/`*_QUERY_HANDLERS` (`index.ts` рядом).
- Новая операция = новая пара команда/запрос + обработчик в своём модуле, а не метод в общем сервисе.
- **Модули не импортируют друг друга ради данных.** `auth` берёт пользователя через `FindUserByEmailQuery`/`CreateUserCommand` по шине, `meetings` — так же; не добавляй `imports: [UsersModule]`. Исключение — `files` → `meetings`: маршруты `meetings/:meetingId/files*` неотделимы от домена встреч и переиспользуют его guard'ы, поэтому импорт прямой.

## Аутентификация

`JwtAuthGuard` (`auth/guards/jwt-auth.guard.ts`) — единственная точка проверки: читает `Authorization: Bearer`, верифицирует через `JwtService.verifyAsync`, кладёт payload в `request.user`, иначе `401`. Глобального guard'а нет — новый защищённый контроллер вешает `@UseGuards(JwtAuthGuard)` сам. `@CurrentUser()` работает только там, где guard уже отработал.

Чтобы guard заработал в чужом модуле: модуль должен и импортировать `AuthModule` (там класс определён и экспортирован), и **отдельно** перечислить `JwtAuthGuard` в своих `providers` — тип по ссылке резолвится в DI-контексте модуля-потребителя, где должны быть видны и провайдер, и его зависимость `JwtService` (поэтому `AuthModule` реэкспортирует ещё и `JwtModule`). Пример — `MeetingsModule`.

Токен — JWT HS256, payload `{ sub, email }`, секрет и TTL из `JWT_SECRET`/`JWT_EXPIRES_IN`. E-mail нормализуется в DTO (trim + lowercase), пароль — bcrypt-хэш. `POST /auth/login` отвечает одинаковым `401` и на неверный пароль, и на неизвестный e-mail — не расщепляй эти случаи.

### UploadTokenService (scoped upload-токен)

`auth/upload-token.service.ts` выдаёт отдельный короткоживущий JWT для загрузки файла в конкретную встречу: `issue(userId, meetingId)` → `{ uploadToken, expiresAt }`, payload `{ sub, meetingId, scope: 'file-upload' }`. Тот же `JWT_SECRET`, но TTL из `UPLOAD_TOKEN_EXPIRES_IN` (по умолчанию `5m`) — он переопределяет `expiresIn` из `JwtModule` и должен оставаться заведомо короче `JWT_EXPIRES_IN`. `expiresAt` берётся из claim `exp` подписанного токена, а не считается отдельно.

Зачем отдельный токен: это единственный токен, пересекающий границу сервер→браузер (загрузка идёт напрямую из браузера ради прогресса `XMLHttpRequest`), поэтому его кража не должна давать доступ к аккаунту.

**Пока это только выдача.** Сервис не зарегистрирован в `AuthModule` и не подключён к маршрутам; endpoint выдачи, guard проверки `scope`/`meetingId` и отклонение такого токена на прочих маршрутах — следующие фазы. До этого выдавать его наружу нельзя: подписан он тем же секретом, и `JwtAuthGuard` пропустил бы его как обычный access-токен (с `request.user.email === undefined`). Контекст — `docs/prd-scoped-file-upload-token.md`, `docs/plan-scoped-file-upload-token.md`, `docs/research-scoped-file-upload-token.md`.

## Встречи и файлы

Маршруты (точные коды ответов и форма тела — в контроллерах и `dto/`, не дублируй их здесь):

- `meetings.controller.ts` — `POST /meetings`, `GET /meetings/:meetingId`, `POST /meetings/:meetingId/participants`.
- `files.controller.ts` — `POST|GET /meetings/:meetingId/files`, `GET|DELETE /meetings/:meetingId/files/:fileId`.

Guard'ы:

- `MeetingParticipantGuard` — переиспользуемый: `404`, если встречи нет, `403`, если пользователь не участник. Ставится **вторым после `JwtAuthGuard`** на любом маршруте с `:meetingId`, доступном участникам.
- `MeetingOrganizerGuard` — ownership-guard, пропускает только `Meeting.organizerId`. Используется **вместо** `MeetingParticipantGuard` (не вместе — организатор всегда участник) на `DELETE .../files/:fileId`.
- `MeetingsModule` экспортирует оба guard'а и `MEETINGS_REPOSITORY`; `FilesModule` импортирует модуль и переобъявляет их в своих `providers` — тем же способом, каким `MeetingsModule` переобъявляет `JwtAuthGuard`.
- Guard участия проверяет только участие в `:meetingId` из пути, а не связь `:fileId` с встречей — поэтому обработчики файлов ищут через `findByIdForMeeting` и отдают `404` для файла из чужой встречи.

Загрузка файлов:

- `MeetingFileInterceptor` — **не** обёртка над `FileInterceptor('file', {...})`: опции того статичны на момент объявления декоратора (до инициализации DI) и не могут прочитать `ConfigService`. Это собственный `NestInterceptor`, руками вызывающий `multer(...).single('file')` с опциями от `MeetingFilesConfigService`. Он же проверяет `query.category` **до** вызова multer: Nest применяет пайпы `@Query()` уже внутри `next.handle()`, то есть после интерсептора, и `class-validator` не успел бы отклонить невалидную категорию до записи файла на диск.
- Размер и mime-тип проверяются намеренно в разных местах: лимит (`MEETING_FILE_MAX_SIZE_BYTES`) — в `multer` (`limits.fileSize` рвёт поток до полной записи, `MulterError` → `413`), mime-тип — в `UploadMeetingFileHandler` (файл уже на диске; заявленный `Content-Type` — то, что положил клиент, а не проверка содержимого). При отклонении обработчик удаляет файл через `FileStorage`.
- `storagePath` — `crypto.randomUUID()` без расширения, не `originalname`: одним ходом закрывает path traversal через имя файла. Абсолютный путь всегда собирается как `MeetingFilesConfigService.storageDir` + `storagePath` и никогда не хранится в БД целиком — так каталог хранения можно переносить, не трогая записи.
- `FILE_STORAGE` (`storage/file-storage.ts`) — тонкая обёртка над `fs` (`remove`/`createReadStream`), чтобы unit-тесты обходились без диска.
- `GET .../files/:fileId` отдаёт `StreamableFile`, заголовки выставляются на `@Res({ passthrough: true })` **до** возврата: `Content-Type` из `mimeType`, `Content-Disposition: attachment` с ASCII-fallback `filename` и `filename*=UTF-8''...` для не-ASCII имён, `Content-Length` из `sizeBytes`. Nest уважает уже выставленный `Content-Type` и не подменяет его на `application/octet-stream`.
- Переменные окружения: `MEETING_FILES_STORAGE_DIR`, `MEETING_FILE_MAX_SIZE_BYTES`, `MEETING_FILE_ALLOWED_RECORDING_MIME_TYPES`, `MEETING_FILE_ALLOWED_ATTACHMENT_MIME_TYPES` (списки через запятую) — в `.env*` и `docker-compose.yml`. В Docker каталог хранения — volume `meeting_files` поверх `apps/api/storage/meeting-files`, иначе бинарные файлы писались бы в рабочее дерево на хосте.
