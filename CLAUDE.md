# CLAUDE.md

Инструкции для Claude Code при работе с этим репозиторием.

## Обзор проекта

`video-meetings` — монорепозиторий (npm workspaces) с двумя приложениями:

- **`apps/web`** — фронтенд на Next.js (React 19, App Router, TypeScript).
- **`apps/api`** — бэкенд на NestJS (TypeScript).

Подробности по каждому приложению — в его собственном `CLAUDE.md` (`apps/web/CLAUDE.md`, `apps/api/CLAUDE.md`).

## Структура

```
.
├── apps/
│   ├── web/   — Next.js фронтенд
│   └── api/   — NestJS бэкенд
├── docker/
│   └── postgres/init/  — init-скрипты Postgres (создание тестовой базы)
├── docker-compose.yml — dev-окружение для web, api и db
└── package.json        — корневой workspaces-манифест со скриптами-обёртками
```

## Node.js — только в Docker

**Не используй локальный Node/npm.** Любая Node-команда (`npm`, `npx`, `node`, `nest`, `jest`, `eslint`, `prettier`, `prisma`) выполняется в контейнере нужного сервиса — версия Node, нативные бинарники (schema-engine Prisma) и `node_modules` должны совпадать у всех и с тем, что едет в прод.

```bash
docker compose up -d              # поднять web, api и db
docker compose up -d db api       # только бэкенд с базой

docker compose exec api npm run test:api   # команда в уже поднятом сервисе
docker compose run --rm api npm run build:api  # разовый запуск, сервис не поднят
```

- `npm install` — только `docker compose exec api npm install` из корня (никогда в `apps/*`, своих `node_modules` там нет). Пакеты сразу видны на хосте — `node_modules` в бинд-маунте, а не в томе.
- `deps` — одноразовый сервис, ставит зависимости при старте; `web`/`api` ждут его завершения. После правки `package.json` достаточно `docker compose up -d`.
- Если `node_modules` разъехались с `package.json`: `rm -rf node_modules apps/*/node_modules && docker compose up -d`.
- Ниже подразумевается префикс `docker compose exec <сервис>`; голый `npm ...` в документации — то, что выполняется **внутри** контейнера.

### node_modules и IDE

Репозиторий монтируется в контейнеры целиком (`.:/app`) вместе с `node_modules` — так IDE (IDEA/WebStorm) индексирует те же пакеты, с которыми работает контейнер, включая сгенерированный код (`apps/api/src/generated/prisma`). Сервисы запускаются от `${DOCKER_UID:-1000}:${DOCKER_GID:-1000}`, чтобы созданные контейнером файлы принадлежали хостовому пользователю — если твои `id -u`/`id -g` не 1000, экспортируй `DOCKER_UID`/`DOCKER_GID` (или пропиши в корневом `.env`).

Файлы, оставшиеся от root (артефакты старой конфигурации), чинятся без хостового Node:

```bash
docker run --rm -v "$PWD:/app" -w /app node:24-slim \
  find . -user 0 -exec chown "$(id -u):$(id -g)" {} +
```

`node_modules` собраны под Linux-контейнер — запускать их хостовым Node всё равно нельзя, IDE использует их только для подсветки и переходов по коду.

## Команды (из корня репозитория, внутри контейнера)

Через npm workspaces, обёртки уже настроены в корневом `package.json`:

```bash
npm run dev:web       # next dev
npm run dev:api       # nest start --watch

npm run build         # оба приложения (web, затем api)
npm run build:web
npm run build:api

npm run lint           # линт обоих приложений
npm run lint:web
npm run lint:api

npm run format          # форматирование обоих приложений
npm run format:web
npm run format:api

npm run test           # unit-тесты (сейчас только api)
npm run test:api

npm run test:e2e       # e2e-тесты (сейчас только api)
npm run test:e2e:api
```

Полностью, с префиксом: `docker compose exec api npm run test:e2e:api`.

## Docker

`docker-compose.yml`:

- `deps` — единственное место, где выполняется `npm install`; `web`/`api` стартуют только после его успешного завершения (`service_completed_successfully`).
- `web` → порт `3000`. `API_URL=http://api:3000` — адрес бэкенда для серверных запросов Next.js (server actions, RSC). `NEXT_PUBLIC_API_URL=http://localhost:3001` — адрес для прямых запросов из браузера (сейчас только загрузка файла встречи, см. `apps/web/CLAUDE.md`) — порт хоста, а не docker-имя сервиса, недоступное из браузера.
- `api` → порт `3001` (внутри контейнера `3000`), стартует после healthcheck `db`. Перед стартом выполняет `prisma generate` и `prisma migrate deploy`.
- `db` → Postgres 17, порт `5432`, данные в volume `db_data`. Создаёт базу `video_meetings` и, через init-скрипты `docker/postgres/init`, `video_meetings_test` для e2e. Строки подключения — в `apps/api/.env`/`.env.test`, хост базы — `db` (имя сервиса).

Файлы встреч (см. `apps/api/CLAUDE.md`, «Файлы встречи») пишутся в именованный volume `meeting_files`, примонтированный поверх `apps/api/storage/meeting-files` внутри бинд-маунта `.:/app` — иначе бинарные пользовательские файлы оказались бы прямо в рабочем дереве репозитория на хосте.

`web`, `api` и `deps` монтируют репозиторий целиком и запускаются от хостового uid/gid (см. «node_modules и IDE» выше); общие настройки — в YAML-якоре `x-node-common`. `web`/`api` используют свой `Dockerfile.dev`, `deps` переиспользует образ `api`. Базовый образ — `node:24-slim`: Prisma 7 требует Node `^20.19 || ^22.12 || >=24.0`, а её нативному schema-engine нужен `openssl` (на musl/alpine ломается). Dev-образы не копируют исходники и не ставят зависимости — всё приезжает bind-mount'ом. `HOME` контейнеров — `/home/app` (том `node_home`, общий кеш npm).

## Git pre-commit хук (husky)

`.husky/pre-commit` перед каждым `git commit` поднимает окружение (если не запущено) и прогоняет линт и тесты обоих приложений, включая e2e; коммит блокируется (`set -e`), если что-то падает:

```bash
docker compose up -d --wait db api web

docker compose exec -T web npm run lint:web
docker compose exec -T api npm run lint:api
docker compose exec -T api npm run test:api
docker compose exec -T api npm run test:e2e:api
```

Стандартный механизм husky (скрипт `prepare`, прописывающий `core.hooksPath` при `npm install`) здесь не срабатывает — `npm install` выполняется в контейнере `api`, где нет `git`. Поэтому один раз на хосте после клонирования:

```bash
git config core.hooksPath .husky
```

## Хуки, MCP-серверы и скиллы Claude Code

В `.claude/` настроены хуки, MCP-серверы (`.mcp.json`) и скиллы (`.claude/skills/*`, источники и хэши — `skills-lock.json`). Это не декоративная инфраструктура: если задача попадает в область хука/MCP/скилла — используй его, не решай задачу вручную «с нуля» и не жди явной просьбы.

### Хуки

- **format-on-write** (`.claude/hooks/format-on-write.js`, `PostToolUse` на `Write|Edit|NotebookEdit`) — после каждой правки файла автоматически прогоняет его через локальный Prettier (`--ignore-unknown --write`). Форматировать файл вручную не нужно — хук это уже сделал. Он не заменяет ESLint и не отменяет правило «перед коммитом прогонять `lint` и `format`» — форматирует только Prettier'ом изменённый файл, не весь набор правил линтера.

### MCP-серверы

- **playwright** (`.mcp.json`, `mcp__playwright__browser_*`) — браузерная автоматизация, обязателен для любой проверки UI в `apps/web` (навигация, снапшоты доступности, скриншоты, взаимодействие с формами) — порядок и чек-лист см. в `apps/web/CLAUDE.md`, «Проверка UI-изменений». Визуальную/UI-задачу без прогона через этот MCP считать проверенной нельзя.

### Скиллы

| Скилл                         | Когда использовать                                                                                                                                 |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `heroui-react`                | Работа с компонентами HeroUI v3 в `apps/web` — вёрстка, установка `@heroui/react`, темизация, поиск актуальной документации конкретного компонента |
| `vercel-react-best-practices` | Написание, ревью или рефакторинг React/Next.js кода в `apps/web` — производительность рендеринга, работы с данными, размера бандла                 |
| `ui-ux-pro-max`               | Любые визуальные/UX-решения в `apps/web` (вёрстка, цвет, типографика, доступность, анимация) — обязателен в процессе «Проверка UI-изменений»       |
| `nestjs-best-practices`       | Написание, ревью или рефакторинг кода `apps/api` — модули, dependency injection, безопасность, производительность NestJS                           |
| `multi-stage-dockerfile`      | Правка существующего `Dockerfile.dev` или добавление нового Docker-файла — multi-stage сборки под конкретный стек                                  |
| `git-commit`                  | Создание git-коммита — анализ диффа, conventional commit message, осмысленный стейджинг                                                            |
| `requesting-code-review`      | Перед тем как считать крупную фичу или задачу завершённой (особенно перед мержем) — самопроверка результата на соответствие требованиям            |

Детали по HeroUI-, React/Next.js- и UI/UX-скиллам — в `apps/web/CLAUDE.md`; по NestJS-скиллу — в `apps/api/CLAUDE.md`.

## Общие соглашения

- Язык: TypeScript везде.
- Всё, что требует Node.js, — только в Docker (см. «Node.js — только в Docker»).
- Форматирование: Prettier (корневой `.prettierrc` + локальные настройки в `apps/api`).
- Перед коммитом — прогонять `lint` и `format` для изменённого приложения.
- Не смешивай логику web и api — общего кода/пакета между ними пока нет, изменения делай точечно в соответствующем `apps/*`.

## Поддержание документации в актуальном состоянии

При любом архитектурном изменении обновляй соответствующий `CLAUDE.md` в том же коммите/PR: добавление/удаление приложения или пакета в `apps/*`, изменение сборки/запуска (npm-скрипты, `docker-compose.yml`, `Dockerfile.dev`), смена ключевых зависимостей/фреймворков, изменение структуры каталогов, появление общего кода между `web` и `api`.

- Корневой `CLAUDE.md` — для общего для монорепозитория (структура `apps/*`, корневые команды, Docker, общие соглашения).
- `apps/web/CLAUDE.md` / `apps/api/CLAUDE.md` — для внутренней структуры/команд/соглашений конкретного приложения.
- Устаревшая документация (пути, команды, стек, которых уже нет в коде) — незавершённая задача; приведи `CLAUDE.md` в соответствие с кодом, прежде чем считать работу законченной.
- Не дублируй в `CLAUDE.md` содержимое файлов — только структуру, команды и соглашения, нужные для ориентации в проекте.
