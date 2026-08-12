# CLAUDE.md

Инструкции для Claude Code при работе с этим репозиторием.

## Обзор

`video-meetings` — монорепозиторий (npm workspaces) из двух приложений: **`apps/web`** (Next.js, React 19, App Router) и **`apps/api`** (NestJS). Подробности по каждому — в его собственном `CLAUDE.md`. Рядом: `docker/postgres/init/` (init-скрипты Postgres, создают тестовую базу), `docker-compose.yml`, корневой `package.json` со скриптами-обёртками.

## Node.js — только в Docker

**Не используй локальный Node/npm.** Любая Node-команда (`npm`, `npx`, `node`, `nest`, `jest`, `eslint`, `prettier`, `prisma`) выполняется в контейнере нужного сервиса — версия Node, нативные бинарники (schema-engine Prisma) и `node_modules` должны совпадать у всех и с тем, что едет в прод.

```bash
docker compose up -d                            # web, api и db
docker compose exec api npm run test:api        # команда в поднятом сервисе
docker compose run --rm api npm run build:api   # разовый запуск, сервис не поднят
```

- `npm install` — только `docker compose exec api npm install` **из корня** (никогда в `apps/*`, своих `node_modules` там нет). Пакеты сразу видны на хосте — `node_modules` в бинд-маунте, а не в томе.
- `deps` — одноразовый сервис, ставящий зависимости при старте; `web`/`api` ждут его завершения. После правки `package.json` достаточно `docker compose up -d`.
- Разъехались `node_modules` и `package.json`: `rm -rf node_modules apps/*/node_modules && docker compose up -d`.
- В документации голый `npm ...` означает команду **внутри** контейнера.

### node_modules и IDE

Репозиторий монтируется в контейнеры целиком (`.:/app`) вместе с `node_modules` — так IDE индексирует те же пакеты, с которыми работает контейнер, включая сгенерированный код (`apps/api/src/generated/prisma`). Сервисы запускаются от `${DOCKER_UID:-1000}:${DOCKER_GID:-1000}`, чтобы созданные контейнером файлы принадлежали хостовому пользователю — если твои `id -u`/`id -g` не 1000, экспортируй `DOCKER_UID`/`DOCKER_GID` (или пропиши в корневом `.env`). Сами `node_modules` собраны под Linux-контейнер, хостовым Node их запускать нельзя — IDE использует их только для подсветки и переходов.

Файлы, оставшиеся от root, чинятся без хостового Node:

```bash
docker run --rm -v "$PWD:/app" -w /app node:24-slim \
  find . -user 0 -exec chown "$(id -u):$(id -g)" {} +
```

## Команды из корня

Обёртки в корневом `package.json`: `dev:web`/`dev:api`, `build`/`build:web`/`build:api`, `lint`/`lint:web`/`lint:api`, `format`/`format:web`/`format:api`, `test`/`test:api`, `test:e2e`/`test:e2e:api` (unit и e2e сейчас есть только у api). Без суффикса — оба приложения. Полностью: `docker compose exec api npm run test:e2e:api`.

## Docker

- `deps` — единственное место, где выполняется `npm install`; `web`/`api` стартуют только после его успешного завершения (`service_completed_successfully`).
- `web` → порт `3000`. `API_URL=http://api:3000` — бэкенд для серверных запросов Next.js (server actions, RSC). `NEXT_PUBLIC_API_URL=http://localhost:3001` — для прямых запросов из браузера (сейчас только загрузка файла встречи): порт хоста, а не docker-имя сервиса, из браузера недоступное.
- `api` → порт хоста `3001` (в контейнере `3000`), стартует после healthcheck `db`, перед стартом выполняет `prisma generate` и `prisma migrate deploy`.
- `db` → Postgres 17, порт `5432`, данные в volume `db_data`. Базы `video_meetings` и `video_meetings_test` (вторая — из init-скриптов). Хост базы в строках подключения — `db`, имя сервиса.
- Файлы встреч пишутся в именованный volume `meeting_files` поверх `apps/api/storage/meeting-files` внутри бинд-маунта — иначе бинарные пользовательские файлы оказались бы прямо в рабочем дереве репозитория на хосте.
- Базовый образ — `node:24-slim`: Prisma 7 требует Node `^20.19 || ^22.12 || >=24.0`, а её нативному schema-engine нужен `openssl` (на musl/alpine ломается). Dev-образы не копируют исходники и не ставят зависимости — всё приезжает bind-mount'ом. `HOME` контейнеров — `/home/app` (том `node_home`, общий кеш npm). Общие настройки сервисов — в YAML-якоре `x-node-common`.

## Git pre-commit хук (husky)

`.husky/pre-commit` перед каждым коммитом поднимает окружение и прогоняет `lint` обоих приложений плюс `test:api` и `test:e2e:api`; при падении коммит блокируется (`set -e`).

Стандартный механизм husky (скрипт `prepare` при `npm install`) здесь не срабатывает — `npm install` идёт в контейнере `api`, где нет `git`. Поэтому один раз на хосте после клонирования:

```bash
git config core.hooksPath .husky
```

## Хуки, MCP-серверы и скиллы Claude Code

В `.claude/` настроены хуки, MCP-серверы (`.mcp.json`) и скиллы (`.claude/skills/*`). Это не декоративная инфраструктура: попадает задача в область хука/MCP/скилла — используй его, не решай вручную «с нуля» и не жди явной просьбы.

- **format-on-write** (`PostToolUse` на `Write|Edit|NotebookEdit`) — прогоняет изменённый файл через Prettier. Форматировать вручную не нужно; ESLint это не заменяет.
- **playwright MCP** (`mcp__playwright__browser_*`) — обязателен для любой проверки UI в `apps/web`; порядок и чек-лист — в `apps/web/CLAUDE.md`. UI-задачу без прогона через него считать проверенной нельзя.

| Скилл                         | Когда использовать                                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `heroui-react`                | Компоненты HeroUI v3 в `apps/web` — вёрстка, установка, темизация, документация (API меняется между мажорами) |
| `vercel-react-best-practices` | Написание/ревью/рефакторинг React/Next.js кода — рендеринг, работа с данными, размер бандла                   |
| `ui-ux-pro-max`               | Любые визуальные/UX-решения в `apps/web` — обязателен в процессе «Проверка UI-изменений»                      |
| `nestjs-best-practices`       | Написание/ревью/рефакторинг кода `apps/api` — модули, DI, безопасность, производительность                    |
| `multi-stage-dockerfile`      | Правка `Dockerfile.dev` или новый Docker-файл                                                                 |
| `git-commit`                  | Создание коммита — анализ диффа, conventional commit message, стейджинг                                       |
| `requesting-code-review`      | Перед тем как считать крупную фичу завершённой (особенно перед мержем)                                        |

## Общие соглашения

- TypeScript везде; всё, что требует Node.js, — только в Docker.
- Форматирование — Prettier (корневой `.prettierrc` + локальные настройки в `apps/api`). Перед коммитом прогонять `lint` и `format` для изменённого приложения.
- Не смешивай логику web и api — общего кода/пакета между ними пока нет, изменения делай точечно в соответствующем `apps/*`.
- Архитектурное изменение (новое приложение/пакет, смена сборки или запуска, ключевых зависимостей, структуры каталогов) — обнови соответствующий `CLAUDE.md` в том же изменении. Списки файлов, перечни npm-скриптов и HTTP-контракты в документацию **не** выноси: они дублируют код, устаревают первыми и читаются быстрее из исходников.
