# CLAUDE.md — apps/api

NestJS бэкенд (TypeScript). Часть монорепозитория — общие сведения см. в корневом `CLAUDE.md`.

## Структура

```
apps/api/
├── src/
│   ├── main.ts                  — точка входа (bootstrap Nest-приложения)
│   ├── setup-app.ts             — общая настройка (ValidationPipe, CORS) для main.ts и e2e
│   ├── load-env.ts              — загрузка .env/.env.test для Prisma CLI и e2e
│   ├── app.module.ts            — корневой модуль (ConfigModule, PrismaModule, UsersModule,
│   │                              AuthModule, MeetingsModule, FilesModule)
│   ├── app.controller.ts / app.service.ts (+ .spec.ts)
│   ├── prisma/                  — PrismaService (Prisma Client) + глобальный PrismaModule
│   ├── users/, auth/, meetings/, files/ — модули по CQRS, см. разделы ниже
│   └── generated/prisma/        — сгенерированный Prisma Client (не коммитится)
├── prisma/
│   ├── schema.prisma            — модели (User, Meeting, MeetingParticipant, MeetingFile)
│   └── migrations/              — SQL-миграции
├── prisma.config.ts             — конфиг Prisma CLI (грузит окружение через load-env)
├── test/                        — e2e-тесты (jest-e2e.json)
│   ├── setup-env.ts             — jest setupFiles: NODE_ENV=test + .env.test
│   ├── app/auth/meetings/files.e2e-spec.ts — контракты /*
│   └── utils/jwt.ts             — хелпер разбора JWT для тестов
├── .env / .env.test / .env.example — окружение (в git только .env.test и .env.example)
├── nest-cli.json                — конфиг Nest CLI (sourceRoot: src)
├── eslint.config.mjs            — typescript-eslint + eslint-plugin-prettier
├── tsconfig.json / tsconfig.build.json
└── Dockerfile.dev
```

## Команды (внутри контейнера api)

Локальный Node.js не используется — см. «Node.js — только в Docker» в корневом `CLAUDE.md`. Каждая команда — `docker compose exec api npm run <скрипт>` (или `docker compose run --rm api ...`, если сервис не поднят).

```bash
npm run start        # nest start
npm run start:dev    # nest start --watch (основной режим для разработки)
npm run start:debug  # nest start --debug --watch
npm run start:prod   # node dist/main (после build)
npm run build        # prisma generate + nest build
npm run lint         # eslint --fix
npm run format       # prettier --write "src/**/*.ts" "test/**/*.ts"

npm run prisma:generate       # сгенерировать Prisma Client в src/generated/prisma
npm run prisma:migrate        # prisma migrate dev (создать/применить миграцию на dev-базе)
npm run prisma:migrate:deploy # применить миграции (dev-база / прод)
npm run prisma:migrate:test   # применить миграции на тестовой базе (NODE_ENV=test)

npm run test         # jest (unit)
npm run test:watch
npm run test:cov
npm run test:e2e     # миграции тестовой базы + jest --config ./test/jest-e2e.json
npm run test:debug
```

Обёртки из корня: `dev:api`, `build:api`, `lint:api`, `format:api`, `test:api`, `test:e2e:api` — например, `docker compose exec api npm run test:e2e:api`.

## Скиллы

- **`nestjs-best-practices`** — при написании, ревью или рефакторинге кода `apps/api`: паттерны модулей, dependency injection, безопасность, производительность NestJS. Использовать по назначению, не дожидаясь явной просьбы.

## Соглашения

- Модульная структура NestJS: каждая фича — свой модуль, регистрируется в `app.module.ts` (или в своём модуле, импортируемом туда).
- Unit-тесты — `*.spec.ts` рядом с исходником, запускаются через jest c `rootDir: src` (секция `jest` в `package.json`).
- Линтер: typescript-eslint (`recommendedTypeChecked`) + prettier как eslint-правило. Отключено `@typescript-eslint/no-explicit-any`, понижены до warn `no-floating-promises`/`no-unsafe-argument`.
- `dist/` — билд-артефакт, не редактировать вручную.
- Docker: `Dockerfile.dev` + сервис `api` в корневом `docker-compose.yml` (порт хоста 3001 → порт контейнера 3000).
- CORS включён в `setup-app.ts` (`app.enableCors`) для main.ts и e2e. Источник — `CORS_ORIGIN` (по умолчанию `http://localhost:3000`; уже задана в `docker-compose.yml`/`.env`/`.env.example`/`.env.test`) — адрес web в браузере пользователя, не docker-имя сервиса `web`. `credentials: true` — задел на будущие запросы из браузера с cookie/`Authorization`.

### База данных и Prisma

- ORM — Prisma 7. Клиент генерируется в `src/generated/prisma` (генератор `prisma-client`, `moduleFormat = "cjs"` — Nest собирается в CommonJS) и в git не хранится: после `npm install`/смены схемы нужен `npm run prisma:generate` (входит в `npm run build`).
- Prisma 7 работает через driver adapter: `PrismaService` создаёт клиент с `PrismaPg` и строкой подключения из `DATABASE_URL`.
- Prisma CLI не читает `.env` сам — переменные грузит `prisma.config.ts` через `src/load-env.ts`: при `NODE_ENV=test` берётся `.env.test`, иначе `.env`. Тот же порядок у `ConfigModule` в `app.module.ts`.
- `docker-compose.yml` передаёт `api` `DATABASE_URL`/`JWT_*` от dev-базы, а dotenv/`ConfigModule` по умолчанию не перетирают уже заданные переменные. Поэтому в тестовом режиме `load-env.ts` грузит `.env.test` с `override: true` (и только его — список путей в режиме override отдал бы приоритет обычному `.env`) и проверяет, что база называется `*_test`. Не убирай override — без него e2e идут в базу разработки и чистят её.
- Базы: `video_meetings` (разработка) и `video_meetings_test` (e2e, создаётся init-скриптом `docker/postgres/init`). Обе в сервисе `db` из корневого `docker-compose.yml`.
- Доступ к данным — через интерфейсы-репозитории (`UsersRepository`/`USERS_REPOSITORY`, `MeetingsRepository`/`MEETINGS_REPOSITORY`, `FilesRepository`/`FILES_REPOSITORY`), инжектируются только внутри своего модуля — обработчики команд/запросов не зависят от Prisma напрямую (детали — разделы CQRS ниже).
- `Meeting`/`MeetingParticipant` ссылаются на `User` по FK (`organizerId`, `userId`) — `meeting_participants` уникален по `(meetingId, userId)`, удаление `Meeting` каскадно удаляет её `MeetingParticipant`.
- `MeetingFile` ссылается на `Meeting` (`meetingId`, `onDelete: Cascade`) и `User` (`uploadedById`); `category` — enum `MeetingFileCategory` (`RECORDING` | `ATTACHMENT`). `storagePath` — внутреннее имя файла на диске (см. «Файлы встречи»), никогда не отдаётся через API.

### Тесты

- Unit-тесты — `*.spec.ts` рядом с исходником, e2e — `test/*.e2e-spec.ts`.
- e2e поднимают приложение через `setupApp()` (тот же `ValidationPipe`, что и в `main.ts`) и ходят в реальную тестовую базу, очищая таблицы в `beforeEach`.
- Окружение e2e выставляет `test/setup-env.ts` (`setupFiles` в `jest-e2e.json`) до импорта `AppModule` — он же принудительно ставит `NODE_ENV=test` (сам jest делает это только если переменная пустая, а из docker-compose приходит `NODE_ENV=development`).
- В конфигах jest есть `moduleNameMapper` для `.js` → `.ts` (сгенерированный Prisma-клиент импортирует файлы с расширением `.js`), `test:e2e` запускается с `NODE_OPTIONS=--experimental-vm-modules` — иначе падает динамический импорт wasm-компилятора Prisma.
- `jest-e2e.json` задаёт `maxWorkers: 1`: все e2e-файлы ходят в одну тестовую базу, а таблицы связаны по FK — параллельные воркеры чистят/пишут одни и те же строки и ловят гонки. При добавлении нового `*.e2e-spec.ts`, если его `beforeEach` чистит таблицу, на которую есть FK из других таблиц (например `users`), чисти сначала зависимые таблицы — как `meetings.e2e-spec.ts`/`auth.e2e-spec.ts` чистят `meetingParticipant`/`meeting` перед `user`, а `files.e2e-spec.ts` — `meetingFile` перед `meetingParticipant`/`meeting`.
- `files.e2e-spec.ts` дополнительно чистит каталог `MEETING_FILES_STORAGE_DIR` целиком в `afterAll` — тестовый путь из `.env.test` отдельный от dev-volume, это не затрагивает файлы разработки.

### Авторизация и пользователи (CQRS)

`auth` и `users` — независимые модули на `@nestjs/cqrs`, не импортирующие друг друга: связь только через общую шину `CommandBus`/`QueryBus` (оба импортируют `CqrsModule`, оба зарегистрированы в `app.module.ts` как сиблинги).

- `src/users/` — создание и поиск пользователей: `users.module.ts` (провайдер `USERS_REPOSITORY`), `users.repository.ts` (интерфейс), `prisma-users.repository.ts`, `commands/create-user.command.ts`+`.handler.ts` (+ `index.ts` → `USERS_COMMAND_HANDLERS`), `queries/find-user-by-email.query.ts`+`.handler.ts` (+ `index.ts` → `USERS_QUERY_HANDLERS`).
- `src/auth/` — генерация/проверка токенов, хэширование и сверка пароля: `auth.module.ts` (`JwtModule`, экспортирует `JwtModule` и `JwtAuthGuard`), `auth.controller.ts` (только маппинг HTTP → команда через `CommandBus`), `access-token.service.ts` (подпись JWT), `upload-token.service.ts` (см. ниже), `commands/register-user`+`login-user` (`.command.ts`/`.handler.ts`, + `index.ts` → `AUTH_COMMAND_HANDLERS`), `guards/jwt-auth.guard.ts` (см. ниже), `decorators/current-user.decorator.ts` (`@CurrentUser()` — достаёт `request.user`), `dto/` — `AuthCredentialsDto` (email+password), `RegisterCredentialsDto` (+ `confirmPassword`, сверяется кастомным декоратором `matches-field.decorator.ts`), `AuthResponse`/`JwtPayload`, `upload-token.dto.ts` (`UPLOAD_TOKEN_SCOPE`, `UploadTokenPayload`, `UploadTokenResponse`).

Правила:

- Контроллер не содержит бизнес-логики: разбирает DTO и делает `commandBus.execute(new XCommand(...))`.
- Команды/запросы наследуют типизированные `Command<TResult>`/`Query<TResult>` из `@nestjs/cqrs` — тип результата выводится в `execute()`.
- Один обработчик на команду/запрос, помечен `@CommandHandler(XCommand)`/`@QueryHandler(XQuery)` и добавлен в `*_COMMAND_HANDLERS`/`*_QUERY_HANDLERS`.
- `auth` получает данные о пользователе только через `FindUserByEmailQuery`/`CreateUserCommand` — не добавляй `imports: [UsersModule]` в `AuthModule` (и наоборот), связь только через шину CQRS. Тот же принцип у `meetings` по отношению к `users` (см. ниже).
- Новая операция = новая пара команда/запрос + обработчик в своём модуле, а не метод в общем сервисе.

Контракт HTTP:

- `POST /auth/register` → тело `{ email, password, confirmPassword }`, `confirmPassword` должен совпадать с `password` (иначе `400`); `201` + `{ accessToken }`, создаёт пользователя; `409`, если e-mail занят.
- `POST /auth/login` → `200` + `{ accessToken }`; `401` с одинаковым ответом и на неверный пароль, и на неизвестный e-mail.
- Токен — JWT (HS256), payload `{ sub: id пользователя, email }`, секрет и TTL из `JWT_SECRET`/`JWT_EXPIRES_IN`.
- E-mail нормализуется в DTO (trim + lowercase), пароль хранится хэшем bcrypt.

### JwtAuthGuard и @CurrentUser

`JwtAuthGuard` (`src/auth/guards/jwt-auth.guard.ts`) — единственная точка проверки аутентификации HTTP-запросов: читает `Authorization: Bearer <token>`, проверяет подпись/срок через `JwtService.verifyAsync`, при успехе кладёт payload в `request.user`, иначе `401`. Применяется точечно через `@UseGuards(JwtAuthGuard)` на каждом защищённом маршруте (глобального guard'а нет) — новый защищённый контроллер обязан навесить его сам.

`@CurrentUser()` — используется только на маршрутах, где `JwtAuthGuard` уже отработал.

### UploadTokenService (scoped upload-токен)

`UploadTokenService` (`src/auth/upload-token.service.ts`) выдаёт отдельный короткоживущий JWT для загрузки файла в конкретную встречу: `issue(userId, meetingId)` → `{ uploadToken, expiresAt }`. Payload — `{ sub, meetingId, scope: 'file-upload' }` (`dto/upload-token.dto.ts`), тот же секрет `JWT_SECRET`, но TTL из `UPLOAD_TOKEN_EXPIRES_IN` (по умолчанию `5m`) — он переопределяет `expiresIn` из `JwtModule` и должен оставаться заведомо короче `JWT_EXPIRES_IN`. `expiresAt` берётся из claim `exp` уже подписанного токена, а не считается отдельно.

Зачем отдельный токен: это единственный токен, который должен пересекать границу сервер→браузер (загрузка идёт напрямую из браузера ради прогресса `XMLHttpRequest`), поэтому его кража не должна давать доступ к аккаунту — см. `docs/prd-scoped-file-upload-token.md`.

**Пока это только выдача.** Сам сервис ещё не зарегистрирован в `AuthModule` и не подключён к маршрутам: endpoint выдачи, guard проверки `scope`/`meetingId` на `POST /meetings/:meetingId/files` и отклонение такого токена на всех прочих маршрутах — следующие фазы плана. До этого момента upload-токен подписан тем же `JWT_SECRET` и `JwtAuthGuard` пропустил бы его как обычный access-токен (при этом `request.user.email` был бы `undefined`), поэтому выдавать его наружу нельзя.

Чтобы `JwtAuthGuard` заработал в другом модуле (например `meetings`): модуль должен и импортировать `AuthModule` (там определён и экспортирован класс), и **отдельно** перечислить `JwtAuthGuard` в своих `providers` — иначе Nest не сможет сконструировать его через `@UseGuards()` в контроллере этого модуля (тип по ссылке резолвится в контексте DI модуля-потребителя, для чего там должен быть виден и сам провайдер, и его зависимость `JwtService` — отсюда `AuthModule` реэкспортирует ещё и `JwtModule`). См. `MeetingsModule` как пример.

### Встречи и участники (CQRS)

`meetings` — независимый CQRS-модуль, не импортирующий `UsersModule`: пользователя по e-mail (для `AddParticipant`) ищет через `FindUserByEmailQuery` по общей шине, как `auth` — для логина/регистрации.

- `meetings.module.ts` — `CqrsModule`, `AuthModule` (`JwtAuthGuard`/`JwtModule`), провайдер `MEETINGS_REPOSITORY` + обработчики.
- `meetings.controller.ts` — `POST /meetings`, `GET /meetings/:meetingId`, `POST /meetings/:meetingId/participants`.
- `meetings.repository.ts` (интерфейс, токен `MEETINGS_REPOSITORY`), `prisma-meetings.repository.ts`.
- `commands/create-meeting` — создаёт встречу и сразу добавляет организатора первым участником; `add-participant` — ищет пользователя по e-mail (`FindUserByEmailQuery`), добавляет в участники (+ `index.ts` → `MEETINGS_COMMAND_HANDLERS`).
- `queries/get-meeting` — встреча + список участников (+ `index.ts` → `MEETINGS_QUERY_HANDLERS`).
- `guards/meeting-participant.guard.ts` — `MeetingParticipantGuard`: `404`, если встречи нет, `403`, если текущий пользователь (`request.user`) не `MeetingParticipant`; читает `:meetingId` из params.
- `guards/meeting-organizer.guard.ts` — `MeetingOrganizerGuard`: та же проверка `404`, но `403`, если пользователь не `Meeting.organizerId` (строже `MeetingParticipantGuard`); используется на `DELETE .../files/:fileId`.
- `dto/` — `CreateMeetingDto` (title), `AddParticipantDto` (email, та же нормализация, что у `AuthCredentialsDto`), `MeetingResponse` + `toMeetingResponse` (маппер домен → HTTP-ответ).

Правила:

- `MeetingParticipantGuard` переиспользуемый: на любом маршруте с `:meetingId`, где доступ ограничен участниками (`GET /meetings/:meetingId`, `POST /meetings/:meetingId/participants`, `POST /meetings/:meetingId/files`). Всегда идёт вторым после `JwtAuthGuard` в `@UseGuards(...)`. `MeetingsModule` экспортирует `MeetingParticipantGuard`, `MeetingOrganizerGuard` и `MEETINGS_REPOSITORY` — `FilesModule` импортирует `MeetingsModule` и переобъявляет их в своих `providers`, тем же способом, каким `MeetingsModule` переобъявляет `JwtAuthGuard` из `AuthModule`.
- `MeetingOrganizerGuard` — ownership-guard: пропускает только `Meeting.organizerId`. Используется вместо `MeetingParticipantGuard` (не вместе с ним — организатор всегда участник) там, где операция доступна только создателю: `DELETE /meetings/:meetingId/files/:fileId`.

Контракт HTTP (все маршруты требуют `JwtAuthGuard`; `:meetingId`-маршруты — дополнительно `MeetingParticipantGuard`):

- `POST /meetings` → `{ title }`; `201` + `MeetingResponse` (создатель — организатор и единственный участник); `400` при пустом/отсутствующем `title`.
- `GET /meetings/:meetingId` → `200` + `MeetingResponse`; `403`, если пользователь не участник; `404`, если встречи нет.
- `POST /meetings/:meetingId/participants` → `{ email }`; `201` + обновлённый `MeetingResponse`; `403`/`404` как выше; `409`, если пользователь уже участник.
- `MeetingResponse` = `{ id, title, organizerId, createdAt, participants: { userId, email }[] }`.

### Файлы встречи (CQRS)

`files` — CQRS-модуль файлов встречи: загрузка, список и скачивание содержимого, удаление (план `docs/plan-meeting-file-upload-and-display.md`). В отличие от `auth`/`users`, `files` **напрямую импортирует** `MeetingsModule` (не через шину CQRS) — маршруты `meetings/:meetingId/files*` неотделимы от домена встреч и переиспользуют его guard'ы.

- `files.module.ts` — `CqrsModule`, `AuthModule`, `MeetingsModule`, провайдер `FILES_REPOSITORY` (Prisma), `FILE_STORAGE` (диск) + обработчики.
- `files.controller.ts` — `POST /meetings/:meetingId/files`, `GET .../files`, `GET .../files/:fileId` (стриминг через `StreamableFile`), `DELETE .../files/:fileId`.
- `files.repository.ts` — интерфейс (`create`/`findByIdForMeeting`/`findByMeetingId`/`delete`), токен `FILES_REPOSITORY`, доменные `MeetingFile`/`MeetingFileCategory`; `prisma-files.repository.ts`.
- `meeting-files.config.ts` — `MeetingFilesConfigService`: каталог хранения (абсолютный путь от `process.cwd()`), лимит размера, списки допустимых mime-типов по категориям; на `OnModuleInit` создаёт каталог (`mkdir -p`).
- `storage/file-storage.ts` — интерфейс `FileStorage`, токен `FILE_STORAGE` (`remove`/`createReadStream` по `storagePath` — тонкая обёртка для unit-тестов без диска); `storage/local-file-storage.ts` — `LocalFileStorage` (`fs.unlink`, ошибку только логирует; `fs.createReadStream`).
- `interceptors/meeting-file.interceptor.ts` — `MeetingFileInterceptor`: multer с `diskStorage` (опции от `MeetingFilesConfigService`), проверяет `query.category` до записи файла на диск, переводит `MulterError('LIMIT_FILE_SIZE')` в `413`.
- `commands/upload-meeting-file` — проверяет mime-тип против списка для `category`, при отклонении удаляет файл через `FileStorage` и бросает `400`, иначе сохраняет метаданные; `delete-meeting-file` — находит файл через `findByIdForMeeting` (`404`, если его нет или он из другой встречи), удаляет запись из базы, затем файл с диска через `FileStorage` (проверка организатора — на уровне `MeetingOrganizerGuard` в контроллере, не здесь). `index.ts` → `FILES_COMMAND_HANDLERS`.
- `queries/list-meeting-files` — файлы встречи по `createdAt` (возрастание); `get-meeting-file-content` — находит файл по id, `404`, если его нет или он из другой встречи (guard участия проверяет только участие в `:meetingId` из пути, не связь `:fileId` с ним), иначе метаданные + поток на чтение. `index.ts` → `FILES_QUERY_HANDLERS`.
- `dto/` — `UploadMeetingFileQueryDto` (`category`, `@IsEnum`), `MeetingFileResponse` + `toMeetingFileResponse` (`storagePath` никогда не в ответе).

Правила:

- Nest применяет пайпы/валидацию `@Query()` **после** `NestInterceptor.intercept()` (пайпы вызываются внутри `next.handle()`), поэтому `UploadMeetingFileQueryDto`/`class-validator` не успевает отклонить невалидную `category` до того, как файл уже дошёл до диска через встроенный `FileInterceptor`. Поэтому `MeetingFileInterceptor` — не обёртка над `FileInterceptor('file', {...})` (его опции статичны на момент объявления декоратора, до инициализации DI, и не могут прочитать `ConfigService`), а собственный `NestInterceptor`, руками вызывающий `multer(...).single('file')` с опциями от `MeetingFilesConfigService`; он же проверяет `category` из `request.query` до вызова `multer`, чтобы не оставлять осиротевший файл на диске при невалидной категории.
- Размер/mime-тип проверяются в двух разных местах намеренно: лимит размера (`MEETING_FILE_MAX_SIZE_BYTES`) — на уровне `multer` (`limits.fileSize`, прерывает поток раньше, чем файл полностью запишется), mime-тип — в `UploadMeetingFileHandler` (после того как файл уже на диске, так как заявленный `Content-Type` — то, что положил клиент, а не проверка содержимого).
- `storagePath` в БД — сгенерированный `crypto.randomUUID()` (без расширения), не `originalname` — закрывает path traversal через имя файла одним ходом. Абсолютный путь всегда собирается через `MeetingFilesConfigService.storageDir` + `storagePath`, никогда не хранится целиком в БД — это позволяет переносить каталог хранения, не трогая записи.
- `GET .../files/:fileId` отдаёт файл через `StreamableFile`: контроллер выставляет заголовки (`Content-Type` из `mimeType`, `Content-Disposition` — `attachment` с ASCII-fallback `filename` и `filename*=UTF-8''...` для не-ASCII имён, `Content-Length` из `sizeBytes`) на `@Res({ passthrough: true })` до возврата `StreamableFile` — Nest уважает уже выставленный `Content-Type` и не подставляет `application/octet-stream` по умолчанию.

Контракт HTTP (все маршруты требуют `JwtAuthGuard`; `POST`/`GET` — дополнительно `MeetingParticipantGuard`, `DELETE .../files/:fileId` — `MeetingOrganizerGuard` вместо него):

- `POST /meetings/:meetingId/files?category=RECORDING|ATTACHMENT` → `multipart/form-data`, поле `file`; `201` + `MeetingFileResponse`; `400` при отсутствии файла, невалидной `category` или неподдерживаемом для категории mime-типе; `413` при превышении `MEETING_FILE_MAX_SIZE_BYTES`; `403`/`404` как в «Встречи».
- `GET /meetings/:meetingId/files` → `200` + `MeetingFileResponse[]` (может быть пустым); `403`/`404` как выше.
- `GET /meetings/:meetingId/files/:fileId` → `200` + бинарное содержимое с заголовками `Content-Type`/`Content-Disposition`/`Content-Length`; `403`, если вызывающий не участник встречи; `404`, если встречи/файла нет либо файл принадлежит другой встрече.
- `DELETE /meetings/:meetingId/files/:fileId` → `204` без тела, удаляет запись и файл с диска; `403`, если вызывающий не организатор (в т.ч. участник-не-организатор); `404` как выше.
- `MeetingFileResponse` = `{ id, meetingId, uploadedById, category, originalName, mimeType, sizeBytes, createdAt }` (без `storagePath`).
- Переменные окружения: `MEETING_FILES_STORAGE_DIR`, `MEETING_FILE_MAX_SIZE_BYTES`, `MEETING_FILE_ALLOWED_RECORDING_MIME_TYPES`, `MEETING_FILE_ALLOWED_ATTACHMENT_MIME_TYPES` (списки через запятую) — заданы в `.env`/`.env.example`/`.env.test` и `docker-compose.yml`. Каталог хранения в Docker — именованный volume `meeting_files`, примонтированный поверх `apps/api/storage/meeting-files` (см. корневой `CLAUDE.md`, «Docker») — без него бинарные пользовательские файлы писались бы прямо в рабочее дерево на хосте.

## Поддержание документации в актуальном состоянии

Меняешь архитектуру `apps/api` — новые модули/контроллеры/сервисы, структура `src/`, npm-скрипты, конфигурация NestJS/eslint/jest — обнови этот файл в том же изменении. Устаревшая документация не допускается — считай задачу незавершённой, пока `CLAUDE.md` не приведён в соответствие с фактическим состоянием кода. Изменения, затрагивающие весь монорепозиторий, отражай также в корневом `CLAUDE.md`.

## Plan scored file upload

@/docs/prd-scoped-file-upload-token.md
@docs/plan-scoped-file-upload-token.md
@docs/research-scoped-file-upload-token.md
