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
│   ├── app.controller.ts        — корневой контроллер
│   ├── app.controller.spec.ts   — unit-тест контроллера
│   ├── app.service.ts           — корневой сервис
│   ├── prisma/                  — PrismaService (Prisma Client) + глобальный PrismaModule
│   ├── users/                   — модуль пользователей по CQRS: создание и поиск
│   │                              (интерфейс UsersRepository/USERS_REPOSITORY, команды, запросы)
│   ├── auth/                    — модуль авторизации по CQRS: логин/регистрация, генерация
│   │                              и проверка токенов (контроллер, команды, AccessTokenService,
│   │                              JwtAuthGuard, @CurrentUser)
│   ├── meetings/                — модуль встреч по CQRS: создание встречи, данные встречи
│   │                              с участниками, добавление участника, guard проверки участия
│   ├── files/                   — модуль файлов встречи по CQRS: загрузка файла
│   │                              (multipart), конфигурируемые лимиты, хранение на диске,
│   │                              список файлов встречи, стриминг содержимого файла
│   └── generated/prisma/        — сгенерированный Prisma Client (не коммитится)
├── prisma/
│   ├── schema.prisma            — модели (User, Meeting, MeetingParticipant, MeetingFile)
│   └── migrations/              — SQL-миграции
├── prisma.config.ts             — конфиг Prisma CLI (грузит окружение через load-env)
├── test/                        — e2e-тесты (jest-e2e.json)
│   ├── setup-env.ts             — jest setupFiles: NODE_ENV=test + .env.test
│   ├── app.e2e-spec.ts          — e2e корневого контроллера
│   ├── auth.e2e-spec.ts         — e2e логина/регистрации (контракт /auth/*)
│   ├── meetings.e2e-spec.ts     — e2e встреч и участников (контракт /meetings/*)
│   ├── files.e2e-spec.ts        — e2e загрузки файлов (контракт /meetings/:meetingId/files)
│   └── utils/jwt.ts             — хелпер разбора JWT для тестов
├── .env / .env.test / .env.example — окружение (в git только .env.test и .env.example)
├── nest-cli.json                — конфиг Nest CLI (sourceRoot: src)
├── eslint.config.mjs            — typescript-eslint + eslint-plugin-prettier
├── tsconfig.json / tsconfig.build.json
└── Dockerfile.dev
```

## Команды (внутри контейнера api)

Локальный Node.js не используется — см. раздел «Node.js — только в Docker» в корневом `CLAUDE.md`. Каждая команда ниже выполняется как `docker compose exec api npm run <скрипт> --workspace=api` (или `docker compose run --rm api ...`, если сервис не поднят).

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

Обёртки из корня репозитория: `npm run dev:api`, `npm run build:api`, `npm run lint:api`, `npm run format:api`, `npm run test:api`, `npm run test:e2e:api` — например, `docker compose exec api npm run test:e2e:api`.

## Скиллы

- **`nestjs-best-practices`** — вызывай при написании, ревью или рефакторинге кода `apps/api`: паттерны модулей, dependency injection, безопасность, производительность NestJS. Использовать по назначению, не дожидаясь явной просьбы (см. также сводную таблицу в корневом `CLAUDE.md`).

## Соглашения

- Модульная структура NestJS: каждая фича — свой модуль, регистрируется в `app.module.ts` (или в своём модуле, импортируемом туда).
- Unit-тесты — `*.spec.ts` рядом с исходником (см. `app.controller.spec.ts`), запускаются через jest c `rootDir: src` (см. секцию `jest` в `package.json`).
- Линтер: typescript-eslint (`recommendedTypeChecked`) + prettier как eslint-правило. В конфиге отключено `@typescript-eslint/no-explicit-any` и понижены до warn `no-floating-promises`/`no-unsafe-argument` — учитывай это при добавлении кода.
- `dist/` — билд-артефакт, не редактировать вручную.
- Docker: dev-запуск описан в `Dockerfile.dev` и в корневом `docker-compose.yml` (сервис `api`, порт хоста 3001 → порт контейнера 3000).
- CORS включён в `setup-app.ts` (`app.enableCors`) для main.ts и e2e. Разрешённый источник — `CORS_ORIGIN` (переменная окружения, по умолчанию `http://localhost:3000`; в `docker-compose.yml`, `.env`, `.env.example`, `.env.test` уже задана): адрес web в браузере пользователя, а не docker-имя сервиса `web`. `credentials: true` — на случай будущих запросов из браузера с cookie/`Authorization`.

### База данных и Prisma

- ORM — Prisma 7. Клиент генерируется в `src/generated/prisma` (генератор `prisma-client`, `moduleFormat = "cjs"` — Nest собирается в CommonJS) и в git не хранится: после `npm install`/смены схемы нужен `npm run prisma:generate` (он же входит в `npm run build`).
- Prisma 7 работает через driver adapter: `PrismaService` создаёт клиент с `PrismaPg` и строкой подключения из `DATABASE_URL`.
- Prisma CLI не читает `.env` сам — переменные грузит `prisma.config.ts` через `src/load-env.ts`: при `NODE_ENV=test` берётся `.env.test`, иначе `.env`. Тот же порядок у `ConfigModule` в `app.module.ts`.
- `docker-compose.yml` передаёт контейнеру `api` `DATABASE_URL`/`JWT_*` от базы разработки, а dotenv и `ConfigModule` по умолчанию не перетирают уже заданные переменные. Поэтому в тестовом режиме `load-env.ts` грузит `.env.test` с `override: true` (и только его — со списком путей dotenv в режиме override отдал бы приоритет обычному `.env`) и проверяет, что база называется `*_test`. Не убирай override — без него e2e идут в базу разработки и чистят её.
- Базы: `video_meetings` (разработка) и `video_meetings_test` (e2e-тесты, создаётся init-скриптом `docker/postgres/init`). Обе в сервисе `db` из корневого `docker-compose.yml`.
- Доступ к данным идёт через интерфейсы-репозитории (`UsersRepository`/`USERS_REPOSITORY`, `MeetingsRepository`/`MEETINGS_REPOSITORY`, `FilesRepository`/`FILES_REPOSITORY`), инжектируются только внутри своего модуля — обработчики команд/запросов не зависят от Prisma напрямую (детали — «Авторизация и пользователи (CQRS)», «Встречи и участники (CQRS)», «Файлы встречи (CQRS)»).
- `Meeting`/`MeetingParticipant` ссылаются на `User` по FK (`organizerId`, `userId`) — `meeting_participants` уникален по паре `(meetingId, userId)`, удаление `Meeting` каскадно удаляет её `MeetingParticipant`.
- `MeetingFile` ссылается на `Meeting` (`meetingId`, `onDelete: Cascade`) и `User` (`uploadedById`); `category` — enum Prisma `MeetingFileCategory` (`RECORDING` | `ATTACHMENT`). `storagePath` — внутреннее имя файла на диске (см. «Файлы встречи (CQRS)»), никогда не отдаётся через API.

### Тесты

- Unit-тесты — `*.spec.ts` рядом с исходником, e2e — `test/*.e2e-spec.ts`.
- e2e поднимают приложение через `setupApp()` (тот же `ValidationPipe`, что и в `main.ts`) и ходят в реальную тестовую базу, очищая таблицы в `beforeEach`.
- Окружение e2e выставляет `test/setup-env.ts` (`setupFiles` в `jest-e2e.json`) — до импорта `AppModule`. Он же принудительно ставит `NODE_ENV=test`: сам jest делает это, только если переменная пустая, а из docker-compose приходит `NODE_ENV=development`.
- В конфигах jest есть `moduleNameMapper` для `.js` → `.ts` (сгенерированный Prisma-клиент импортирует файлы с расширением `.js`), а `test:e2e` запускается с `NODE_OPTIONS=--experimental-vm-modules` — иначе падает динамический импорт wasm-компилятора Prisma.
- `jest-e2e.json` задаёт `maxWorkers: 1`: все e2e-файлы ходят в одну и ту же тестовую базу, а таблицы связаны по FK (`meetings`/`meeting_participants`/`meeting_files` → `users`) — параллельные воркеры чистят/пишут одни и те же строки и ловят гонки (нарушение FK, неожиданно исчезнувшие записи). При добавлении нового `*.e2e-spec.ts`, если его `beforeEach` чистит таблицу, на которую есть FK из других таблиц (например `users`), чисти сначала зависимые таблицы — так же, как `meetings.e2e-spec.ts` и `auth.e2e-spec.ts` чистят `meetingParticipant`/`meeting` перед `user`, а `files.e2e-spec.ts` — `meetingFile` перед `meetingParticipant`/`meeting`.
- `files.e2e-spec.ts` дополнительно чистит каталог `MEETING_FILES_STORAGE_DIR` целиком в `afterAll` (см. «Файлы встречи (CQRS)») — тестовый путь из `.env.test` отдельный от dev-volume, так что это не затрагивает файлы разработки.

### Авторизация и пользователи (CQRS)

`auth` и `users` — независимые модули на `@nestjs/cqrs`, не импортирующие друг друга: связь
только через общую шину `CommandBus`/`QueryBus` (оба импортируют `CqrsModule`, оба
зарегистрированы в `app.module.ts` как сиблинги).

```
src/users/                    — создание и поиск пользователей (персистентность)
├── users.module.ts           — CqrsModule, провайдер USERS_REPOSITORY (Prisma) + обработчики
├── users.repository.ts       — интерфейс UsersRepository, токен USERS_REPOSITORY
├── prisma-users.repository.ts
├── commands/
│   ├── create-user.command.ts / .handler.ts
│   └── index.ts               — USERS_COMMAND_HANDLERS
└── queries/
    ├── find-user-by-email.query.ts / .handler.ts
    └── index.ts                — USERS_QUERY_HANDLERS

src/auth/                     — генерация/проверка токенов, хэширование и сверка пароля
├── auth.module.ts            — CqrsModule, JwtModule (экспортирует JwtModule и JwtAuthGuard)
├── auth.controller.ts        — только маппинг HTTP → команда через CommandBus
├── access-token.service.ts   — подпись JWT (общий шаг всех команд)
├── commands/
│   ├── register-user.command.ts / .handler.ts
│   ├── login-user.command.ts   / .handler.ts
│   └── index.ts               — AUTH_COMMAND_HANDLERS
├── guards/
│   └── jwt-auth.guard.ts      — JwtAuthGuard: проверяет Bearer-токен, кладёт payload
│                                 в request.user (AuthenticatedRequest)
├── decorators/
│   └── current-user.decorator.ts — @CurrentUser(): достаёт request.user в контроллерах
└── dto/                       — AuthCredentialsDto (email + password, логин),
                                  RegisterCredentialsDto (расширяет её полем
                                  confirmPassword, сверяется с password через
                                  кастомный декоратор matches-field.decorator.ts),
                                  AuthResponse/JwtPayload
```

Правила:

- Контроллер не содержит бизнес-логики: разбирает DTO и делает `commandBus.execute(new XCommand(...))`.
- Команды/запросы наследуют типизированные `Command<TResult>`/`Query<TResult>` из `@nestjs/cqrs` — тип результата выводится в `execute()`, отдельный дженерик не нужен.
- Один обработчик на команду/запрос, помечен `@CommandHandler(XCommand)`/`@QueryHandler(XQuery)` и добавлен в `*_COMMAND_HANDLERS`/`*_QUERY_HANDLERS` (`commands/index.ts`, `queries/index.ts`).
- `auth` получает данные о пользователе только через `FindUserByEmailQuery`/`CreateUserCommand` — не добавляй `imports: [UsersModule]` в `AuthModule` (и наоборот), связь между модулями только через шину CQRS. Тот же принцип у `meetings` по отношению к `users` (см. ниже).
- Новая операция = новая пара команда/запрос + обработчик в соответствующем модуле, а не метод в общем сервисе.

Контракт HTTP:

- `POST /auth/register` → тело `{ email, password, confirmPassword }` (`RegisterCredentialsDto`, `confirmPassword` должен совпадать с `password` — иначе `400`); `201` + `{ accessToken }`, создаёт пользователя; `409`, если e-mail занят.
- `POST /auth/login` → `200` + `{ accessToken }`, только ищет пользователя; `401` с одинаковым ответом и на неверный пароль, и на неизвестный e-mail.
- Токен — JWT (HS256), payload `{ sub: id пользователя, email }`, секрет и TTL из `JWT_SECRET`/`JWT_EXPIRES_IN`.
- E-mail нормализуется в DTO (trim + lowercase), пароль хранится хэшем bcrypt.

### JwtAuthGuard и @CurrentUser

`JwtAuthGuard` (`src/auth/guards/jwt-auth.guard.ts`) — единственная точка проверки аутентификации HTTP-запросов: читает `Authorization: Bearer <token>`, проверяет подпись/срок через `JwtService.verifyAsync`, при успехе кладёт payload (`JwtPayload`) в `request.user`; иначе `401`. Применяется точечно через `@UseGuards(JwtAuthGuard)` на каждом защищённом маршруте (глобального guard'а нет) — новый защищённый контроллер обязан навесить его сам, не полагаясь на то, что аутентификация проверена где-то ещё.

`@CurrentUser()` (`src/auth/decorators/current-user.decorator.ts`) — параметр-декоратор, достаёт `request.user`, положенный `JwtAuthGuard`; используется только на маршрутах, где этот guard уже отработал.

Чтобы `JwtAuthGuard` заработал в другом модуле (например `meetings`): модуль должен и импортировать `AuthModule` (там определён и экспортирован класс), и **отдельно** перечислить `JwtAuthGuard` в своих `providers` — иначе Nest не сможет сконструировать его через `@UseGuards()` в контроллере этого модуля (тип по ссылке резолвится в контексте DI модуля-потребителя, для чего там должен быть виден и сам провайдер, и его зависимость `JwtService` — отсюда `AuthModule` реэкспортирует ещё и `JwtModule`). См. `MeetingsModule` как пример.

### Встречи и участники (CQRS)

`meetings` — независимый CQRS-модуль, не импортирующий `UsersModule`: пользователя по e-mail (для `AddParticipant`) ищет через `FindUserByEmailQuery` по общей шине `QueryBus`, как `auth` ищет пользователя для логина/регистрации.

```
src/meetings/
├── meetings.module.ts         — CqrsModule, AuthModule (JwtAuthGuard/JwtModule),
│                                 провайдер MEETINGS_REPOSITORY (Prisma) + обработчики
├── meetings.controller.ts     — POST /meetings, GET /meetings/:meetingId,
│                                 POST /meetings/:meetingId/participants
├── meetings.repository.ts     — интерфейс MeetingsRepository, токен MEETINGS_REPOSITORY
├── prisma-meetings.repository.ts
├── commands/
│   ├── create-meeting.command.ts   / .handler.ts — создаёт встречу и сразу
│   │                                 добавляет организатора первым участником
│   ├── add-participant.command.ts  / .handler.ts — ищет пользователя по e-mail
│   │                                 (FindUserByEmailQuery), добавляет в участники
│   └── index.ts                    — MEETINGS_COMMAND_HANDLERS
├── queries/
│   ├── get-meeting.query.ts / .handler.ts — встреча + список участников
│   └── index.ts                     — MEETINGS_QUERY_HANDLERS
├── guards/
│   ├── meeting-participant.guard.ts — MeetingParticipantGuard: 404, если встречи
│   │                                   нет, 403, если текущий пользователь (из
│   │                                   request.user, положенного JwtAuthGuard'ом) —
│   │                                   не MeetingParticipant этой встречи; читает
│   │                                   :meetingId из params
│   └── meeting-organizer.guard.ts   — MeetingOrganizerGuard: та же проверка 404,
│                                       но 403, если пользователь не Meeting.organizerId
│                                       (строже MeetingParticipantGuard); используется
│                                       в Фазе 4 на DELETE .../files/:fileId
└── dto/                              — CreateMeetingDto (title), AddParticipantDto
                                        (email, та же нормализация trim+lowercase,
                                        что у AuthCredentialsDto), MeetingResponse +
                                        toMeetingResponse (маппер домен → HTTP-ответ)
```

Правила:

- `MeetingParticipantGuard` переиспользуемый: применяется на любом маршруте с `:meetingId` в пути, где доступ должен быть ограничен участниками встречи (использован в Фазе 1 на `GET /meetings/:meetingId` и `POST /meetings/:meetingId/participants`; в Фазе 2 — на `POST /meetings/:meetingId/files`, см. ниже). Всегда идёт вторым после `JwtAuthGuard` в `@UseGuards(...)`: читает `request.user`, положенный им. `MeetingsModule` экспортирует и `MeetingParticipantGuard`, и `MeetingOrganizerGuard`, и `MEETINGS_REPOSITORY` (нужен для конструирования guard'ов вне модуля) — `FilesModule` импортирует `MeetingsModule` и переобъявляет их в своих `providers`, тем же способом, каким `MeetingsModule` сам переобъявляет `JwtAuthGuard` из `AuthModule`.
- `MeetingOrganizerGuard` (Фаза 4) — ownership-guard: пропускает только `Meeting.organizerId`, а не любого участника. Используется вместо `MeetingParticipantGuard` (не вместе с ним — организатор всегда участник) там, где операция должна быть доступна только создателю встречи: `DELETE /meetings/:meetingId/files/:fileId`.

Контракт HTTP (все маршруты требуют `JwtAuthGuard`; `:meetingId`-маршруты — дополнительно `MeetingParticipantGuard`):

- `POST /meetings` → тело `{ title }` (`CreateMeetingDto`); `201` + `MeetingResponse` (создатель — организатор и единственный участник); `400` при пустом/отсутствующем `title`.
- `GET /meetings/:meetingId` → `200` + `MeetingResponse` (данные встречи + участники); `403`, если аутентифицированный пользователь не участник; `404`, если встречи нет.
- `POST /meetings/:meetingId/participants` → тело `{ email }` (`AddParticipantDto`); `201` + обновлённый `MeetingResponse`; `403`, если вызывающий не участник; `404`, если встречи нет или пользователь с таким e-mail не найден; `409`, если этот пользователь уже участник.
- `MeetingResponse` = `{ id, title, organizerId, createdAt, participants: { userId, email }[] }`.

### Файлы встречи (CQRS)

`files` — CQRS-модуль файлов встречи: загрузка (Фаза 2), список и скачивание содержимого
(Фаза 3), удаление (Фаза 4) — план `docs/plan-meeting-file-upload-and-display.md`. В
отличие от `auth`/`users`, `files` **напрямую импортирует** `MeetingsModule` (не через
шину CQRS) — маршруты `meetings/:meetingId/files*` неотделимы от домена встреч и
переиспользуют его `MeetingParticipantGuard`/`MeetingOrganizerGuard`, как описано выше.

```
src/files/
├── files.module.ts             — CqrsModule, AuthModule, MeetingsModule, провайдер
│                                  FILES_REPOSITORY (Prisma), FILE_STORAGE (диск) + обработчики
├── files.controller.ts         — POST /meetings/:meetingId/files, GET .../files,
│                                  GET .../files/:fileId (стриминг через StreamableFile),
│                                  DELETE .../files/:fileId
├── files.repository.ts         — интерфейс FilesRepository (create/findByIdForMeeting/
│                                  findByMeetingId/delete), токен FILES_REPOSITORY,
│                                  доменные MeetingFile/MeetingFileCategory
├── prisma-files.repository.ts
├── meeting-files.config.ts     — MeetingFilesConfigService: каталог хранения (абсолютный
│                                  путь, резолвится от process.cwd()), лимит размера,
│                                  списки допустимых mime-типов по категориям; на
│                                  OnModuleInit создаёт каталог хранения (mkdir -p)
├── storage/
│   ├── file-storage.ts         — интерфейс FileStorage, токен FILE_STORAGE: remove по
│   │                              storagePath, createReadStream по storagePath — тонкая
│   │                              обёртка для unit-тестов без диска
│   └── local-file-storage.ts   — LocalFileStorage: fs.unlink (ошибку только логирует),
│                                  fs.createReadStream
├── interceptors/
│   └── meeting-file.interceptor.ts — MeetingFileInterceptor: multer с diskStorage
│       (сконфигурированным через MeetingFilesConfigService), проверяет query.category
│       до записи файла на диск, переводит MulterError('LIMIT_FILE_SIZE') в 413
├── commands/
│   ├── upload-meeting-file.command.ts / .handler.ts — проверяет mime-тип файла
│   │                                 против списка для category, при отклонении удаляет
│   │                                 файл через FileStorage и бросает 400, иначе сохраняет
│   │                                 метаданные
│   ├── delete-meeting-file.command.ts / .handler.ts — находит файл через
│   │                                 findByIdForMeeting (404, если его нет или он
│   │                                 принадлежит другой встрече), удаляет запись из
│   │                                 базы, затем файл с диска через FileStorage;
│   │                                 проверка организатора — на уровне
│   │                                 MeetingOrganizerGuard в контроллере, не здесь
│   └── index.ts                     — FILES_COMMAND_HANDLERS
├── queries/
│   ├── list-meeting-files.query.ts / .handler.ts — файлы встречи, отсортированные
│   │                                 по createdAt (по возрастанию)
│   ├── get-meeting-file-content.query.ts / .handler.ts — находит файл по id, 404,
│   │                                 если его нет или он принадлежит другой встрече
│   │                                 (guard участия проверяет только участие в
│   │                                 :meetingId из пути, не связь :fileId с ним),
│   │                                 иначе отдаёт метаданные + поток на чтение
│   │                                 (FileStorage.createReadStream)
│   └── index.ts                     — FILES_QUERY_HANDLERS
└── dto/                              — UploadMeetingFileQueryDto (category, @IsEnum),
                                        MeetingFileResponse + toMeetingFileResponse
                                        (storagePath никогда не попадает в ответ)
```

Правила:

- Nest применяет пайпы/валидацию `@Query()` **после** `NestInterceptor.intercept()` (пайпы вызываются внутри `next.handle()`), поэтому `UploadMeetingFileQueryDto`/`class-validator` не успевает отклонить невалидную `category` до того, как файл уже дошёл до диска через встроенный `FileInterceptor`. Поэтому `MeetingFileInterceptor` — не обёртка над `FileInterceptor('file', {...})` из `@nestjs/platform-express` (его опции статичны на момент объявления декоратора, до инициализации DI, и не могут прочитать `ConfigService`), а собственный `NestInterceptor`, руками вызывающий `multer(...).single('file')` с опциями от `MeetingFilesConfigService`; он же проверяет `category` из `request.query` до вызова `multer`, чтобы не оставлять осиротевший файл на диске при невалидной категории.
- Размер/mime-тип проверяются в двух разных местах намеренно: лимит размера (`MEETING_FILE_MAX_SIZE_BYTES`) — на уровне `multer` (`limits.fileSize`, прерывает поток раньше, чем файл полностью запишется), mime-тип — в `UploadMeetingFileHandler` (после того как файл уже на диске, так как заявленный `Content-Type` — то, что положил клиент, а не проверка содержимого).
- `storagePath` в БД — сгенерированный `crypto.randomUUID()` (без расширения), не `originalname` — закрывает path traversal через имя файла один ходом. Абсолютный путь всегда собирается через `MeetingFilesConfigService.storageDir` + `storagePath`, никогда не хранится целиком в БД — это позволяет переносить каталог хранения, не трогая записи.
- `GET .../files/:fileId` отдаёт файл через `StreamableFile` (`@nestjs/common`): контроллер выставляет заголовки (`Content-Type` из `mimeType`, `Content-Disposition` — `attachment` с ASCII-fallback `filename` и `filename*=UTF-8''...` для не-ASCII имён, `Content-Length` из `sizeBytes`) на `@Res({ passthrough: true })` до возврата `StreamableFile` — Nest уважает уже выставленный `Content-Type` и не подставляет `application/octet-stream` по умолчанию.

Контракт HTTP (все маршруты требуют `JwtAuthGuard`; `POST`/`GET` — дополнительно `MeetingParticipantGuard`, `DELETE .../files/:fileId` — `MeetingOrganizerGuard` вместо него):

- `POST /meetings/:meetingId/files?category=RECORDING|ATTACHMENT` → `multipart/form-data`, поле `file`; `201` + `MeetingFileResponse`; `400` при отсутствии файла, невалидной `category` или неподдерживаемом для категории mime-типе; `413` при превышении `MEETING_FILE_MAX_SIZE_BYTES`; `403`, если вызывающий не участник встречи; `404`, если встречи нет.
- `GET /meetings/:meetingId/files` → `200` + `MeetingFileResponse[]` (может быть пустым); `403`/`404` как выше.
- `GET /meetings/:meetingId/files/:fileId` → `200` + бинарное содержимое файла с заголовками `Content-Type`/`Content-Disposition`/`Content-Length`; `403`, если вызывающий не участник встречи `:meetingId`; `404`, если встречи нет, файла с таким id нет, либо он принадлежит другой встрече.
- `DELETE /meetings/:meetingId/files/:fileId` → `204` без тела, удаляет запись из базы и файл с диска; `403`, если вызывающий — не организатор встречи (в т.ч. участник-не-организатор); `404`, если встречи нет, файла с таким id нет, либо он принадлежит другой встрече.
- `MeetingFileResponse` = `{ id, meetingId, uploadedById, category, originalName, mimeType, sizeBytes, createdAt }` (без `storagePath`).
- Переменные окружения: `MEETING_FILES_STORAGE_DIR`, `MEETING_FILE_MAX_SIZE_BYTES`, `MEETING_FILE_ALLOWED_RECORDING_MIME_TYPES`, `MEETING_FILE_ALLOWED_ATTACHMENT_MIME_TYPES` (списки через запятую) — заданы в `.env`/`.env.example`/`.env.test` и в `docker-compose.yml` (сервис `api`). Каталог хранения в Docker — именованный volume `meeting_files`, примонтированный поверх `apps/api/storage/meeting-files` внутри бинд-маунта репозитория (см. корневой `CLAUDE.md`, раздел «Docker») — без него бинарные пользовательские файлы писались бы прямо в рабочее дерево на хосте.

## Поддержание документации в актуальном состоянии

Если меняешь архитектуру `apps/api` — появляются новые модули/контроллеры/сервисы, меняется структура `src/`, набор npm-скриптов, конфигурация NestJS/eslint/jest и т.п. — обнови этот файл в том же изменении. Устаревшая документация (пути, команды, соглашения, которых уже нет в коде) не допускается — считай задачу незавершённой, пока `CLAUDE.md` не приведён в соответствие с фактическим состоянием кода. Изменения, затрагивающие весь монорепозиторий (не только `api`), отражай также в корневом `CLAUDE.md`.

## File Upload

План и обоснование технических решений по загрузке/хранению/отдаче файлов встречи (все фазы, не только уже реализованную Фазу 2) — @docs/plan-meeting-file-upload-and-display.md, @docs/prd-meeting-file-upload-and-display.md, @docs/reseach-meeting-file-upload.md.
