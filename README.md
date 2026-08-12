# video-meetings

Монорепозиторий (npm workspaces) из двух приложений:

- **`apps/web`** — Next.js (App Router, React 19, TypeScript, HeroUI v3).
- **`apps/api`** — NestJS (TypeScript, Prisma 7, PostgreSQL).

Рядом: `docker/postgres/init/` (init-скрипты Postgres, создают тестовую базу), `docker-compose.yml`, корневой `package.json` со скриптами-обёртками.

## Требования

Только Docker и Docker Compose. Локальный Node.js не нужен и не используется.

## Быстрый старт

```bash
git clone <repo> && cd video-meetings
git config core.hooksPath .husky   # один раз, см. «Git-хуки»
docker compose up -d               # web, api, db (+ одноразовый deps)
```

Порты хоста: `web` — 3000, `api` — 3001, `db` — 5432. Внутри docker-сети сервисы зовутся по именам (`api:3000`, `db:5432`), а всё, что уходит в браузер (`NEXT_PUBLIC_*`, CORS), адресуется через `localhost` с хостовым портом.

Источник правды по сервисам — `docker-compose.yml` и `apps/*/Dockerfile.dev`: порты, переменные окружения, тома, зависимости старта и причины каждого решения расписаны там в комментариях.

## Node.js — только в контейнере

Любая Node-команда (`npm`, `npx`, `node`, `nest`, `jest`, `eslint`, `prettier`, `prisma`) выполняется в контейнере нужного сервиса — версия Node, нативные бинарники (schema-engine Prisma) и `node_modules` должны совпадать у всех и с тем, что едет в прод.

```bash
docker compose exec api npm run test:api        # команда в поднятом сервисе
docker compose run --rm api npm run build:api   # разовый запуск, сервис не поднят
```

- `npm install` — только `docker compose exec api npm install` **из корня** (никогда в `apps/*`, своих `node_modules` там нет). Пакеты сразу видны на хосте — `node_modules` в бинд-маунте, а не в томе.
- `deps` — одноразовый сервис, ставящий зависимости при старте; `web`/`api` ждут его завершения. После правки `package.json` достаточно `docker compose up -d`.
- Разъехались `node_modules` и `package.json`: `rm -rf node_modules apps/*/node_modules && docker compose up -d`.
- В документации репозитория голый `npm ...` означает команду **внутри** контейнера.

Скрипты-обёртки в корневом `package.json`: `dev:*`, `build*`, `lint*`, `format*`, `test*`, `test:e2e*`. Без суффикса приложения — оба приложения; unit- и e2e-тесты сейчас есть только у `api`.

## node_modules и IDE

Репозиторий монтируется в контейнеры целиком (`.:/app`) вместе с `node_modules` — так IDE индексирует те же пакеты, с которыми работает контейнер, включая сгенерированный код (`apps/api/src/generated/prisma`). Сервисы запускаются от `${DOCKER_UID:-1000}:${DOCKER_GID:-1000}`, чтобы созданные контейнером файлы принадлежали хостовому пользователю — если твои `id -u`/`id -g` не 1000, экспортируй `DOCKER_UID`/`DOCKER_GID` (или пропиши в корневом `.env`).

Сами `node_modules` собраны под Linux-контейнер, хостовым Node их запускать нельзя — IDE использует их только для подсветки и переходов.

Файлы, оставшиеся от root, чинятся без хостового Node:

```bash
docker run --rm -v "$PWD:/app" -w /app node:24-slim \
  find . -user 0 -exec chown "$(id -u):$(id -g)" {} +
```

## Git-хуки (husky)

`.husky/pre-commit` перед каждым коммитом поднимает окружение и прогоняет `lint` обоих приложений плюс `test:api` и `test:e2e:api`; при падении коммит блокируется.

Стандартный механизм husky (скрипт `prepare` при `npm install`) здесь не срабатывает — `npm install` идёт в контейнере `api`, где нет `git`. Поэтому путь к хукам прописывается вручную, один раз после клонирования:

```bash
git config core.hooksPath .husky
```

## Документация для разработки

`CLAUDE.md` в корне и в `apps/*` — рабочие соглашения проекта (в том числе для Claude Code): архитектурные правила, неочевидные решения и обязательные процессы проверки.
