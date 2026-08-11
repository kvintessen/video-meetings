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
│   │                              AuthModule, MeetingsModule)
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
│   └── generated/prisma/        — сгенерированный Prisma Client (не коммитится)
├── prisma/
│   ├── schema.prisma            — модели (User, Meeting, MeetingParticipant)
│   └── migrations/              — SQL-миграции
├── prisma.config.ts             — конфиг Prisma CLI (грузит окружение через load-env)
├── test/                        — e2e-тесты (jest-e2e.json)
│   ├── setup-env.ts             — jest setupFiles: NODE_ENV=test + .env.test
│   ├── app.e2e-spec.ts          — e2e корневого контроллера
│   ├── auth.e2e-spec.ts         — e2e логина/регистрации (контракт /auth/*)
│   ├── meetings.e2e-spec.ts     — e2e встреч и участников (контракт /meetings/*)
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
- Доступ к данным идёт через интерфейсы-репозитории (`UsersRepository`/`USERS_REPOSITORY`, `MeetingsRepository`/`MEETINGS_REPOSITORY`), инжектируются только внутри своего модуля — обработчики команд/запросов не зависят от Prisma напрямую (детали — «Авторизация и пользователи (CQRS)», «Встречи и участники (CQRS)»).
- `Meeting`/`MeetingParticipant` ссылаются на `User` по FK (`organizerId`, `userId`) — `meeting_participants` уникален по паре `(meetingId, userId)`, удаление `Meeting` каскадно удаляет её `MeetingParticipant`.

### Тесты

- Unit-тесты — `*.spec.ts` рядом с исходником, e2e — `test/*.e2e-spec.ts`.
- e2e поднимают приложение через `setupApp()` (тот же `ValidationPipe`, что и в `main.ts`) и ходят в реальную тестовую базу, очищая таблицы в `beforeEach`.
- Окружение e2e выставляет `test/setup-env.ts` (`setupFiles` в `jest-e2e.json`) — до импорта `AppModule`. Он же принудительно ставит `NODE_ENV=test`: сам jest делает это, только если переменная пустая, а из docker-compose приходит `NODE_ENV=development`.
- В конфигах jest есть `moduleNameMapper` для `.js` → `.ts` (сгенерированный Prisma-клиент импортирует файлы с расширением `.js`), а `test:e2e` запускается с `NODE_OPTIONS=--experimental-vm-modules` — иначе падает динамический импорт wasm-компилятора Prisma.
- `jest-e2e.json` задаёт `maxWorkers: 1`: все e2e-файлы ходят в одну и ту же тестовую базу, а таблицы связаны по FK (`meetings`/`meeting_participants` → `users`) — параллельные воркеры чистят/пишут одни и те же строки и ловят гонки (нарушение FK, неожиданно исчезнувшие записи). При добавлении нового `*.e2e-spec.ts`, если его `beforeEach` чистит таблицу, на которую есть FK из других таблиц (например `users`), чисти сначала зависимые таблицы — так же, как `meetings.e2e-spec.ts` и `auth.e2e-spec.ts` чистят `meetingParticipant`/`meeting` перед `user`.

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
│   └── meeting-participant.guard.ts — MeetingParticipantGuard: 404, если встречи
│                                       нет, 403, если текущий пользователь (из
│                                       request.user, положенного JwtAuthGuard'ом) —
│                                       не MeetingParticipant этой встречи; читает
│                                       :meetingId из params
└── dto/                              — CreateMeetingDto (title), AddParticipantDto
                                        (email, та же нормализация trim+lowercase,
                                        что у AuthCredentialsDto), MeetingResponse +
                                        toMeetingResponse (маппер домен → HTTP-ответ)
```

Правила:

- `MeetingParticipantGuard` переиспользуемый: применяется на любом маршруте с `:meetingId` в пути, где доступ должен быть ограничен участниками встречи (использован в Фазе 1 на `GET /meetings/:meetingId` и `POST /meetings/:meetingId/participants`; в следующих фазах — на маршрутах `meetings/:meetingId/files`). Всегда идёт вторым после `JwtAuthGuard` в `@UseGuards(...)`: читает `request.user`, положенный им.
- Организатор встречи не выделен отдельной ролью на уровне guard'ов Фазы 1 — `Meeting.organizerId` используется для этого только в Фазе 4 (удаление файла).

Контракт HTTP (все маршруты требуют `JwtAuthGuard`; `:meetingId`-маршруты — дополнительно `MeetingParticipantGuard`):

- `POST /meetings` → тело `{ title }` (`CreateMeetingDto`); `201` + `MeetingResponse` (создатель — организатор и единственный участник); `400` при пустом/отсутствующем `title`.
- `GET /meetings/:meetingId` → `200` + `MeetingResponse` (данные встречи + участники); `403`, если аутентифицированный пользователь не участник; `404`, если встречи нет.
- `POST /meetings/:meetingId/participants` → тело `{ email }` (`AddParticipantDto`); `201` + обновлённый `MeetingResponse`; `403`, если вызывающий не участник; `404`, если встречи нет или пользователь с таким e-mail не найден; `409`, если этот пользователь уже участник.
- `MeetingResponse` = `{ id, title, organizerId, createdAt, participants: { userId, email }[] }`.

## Поддержание документации в актуальном состоянии

Если меняешь архитектуру `apps/api` — появляются новые модули/контроллеры/сервисы, меняется структура `src/`, набор npm-скриптов, конфигурация NestJS/eslint/jest и т.п. — обнови этот файл в том же изменении. Устаревшая документация (пути, команды, соглашения, которых уже нет в коде) не допускается — считай задачу незавершённой, пока `CLAUDE.md` не приведён в соответствие с фактическим состоянием кода. Изменения, затрагивающие весь монорепозиторий (не только `api`), отражай также в корневом `CLAUDE.md`.

## File Upload

Use this research for it: @docs/reseach-meeting-file-upload.md
