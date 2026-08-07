# CLAUDE.md — apps/api

NestJS бэкенд (TypeScript). Часть монорепозитория — общие сведения см. в корневом `CLAUDE.md`.

## Структура

```
apps/api/
├── src/
│   ├── main.ts                  — точка входа (bootstrap Nest-приложения)
│   ├── app.module.ts            — корневой модуль
│   ├── app.controller.ts        — корневой контроллер
│   ├── app.controller.spec.ts   — unit-тест контроллера
│   └── app.service.ts           — корневой сервис
├── test/                        — e2e-тесты (jest-e2e.json)
├── nest-cli.json                — конфиг Nest CLI (sourceRoot: src)
├── eslint.config.mjs            — typescript-eslint + eslint-plugin-prettier
├── tsconfig.json / tsconfig.build.json
└── Dockerfile.dev
```

## Команды (внутри apps/api)

```bash
npm run start        # nest start
npm run start:dev    # nest start --watch (основной режим для разработки)
npm run start:debug  # nest start --debug --watch
npm run start:prod   # node dist/main (после build)
npm run build        # nest build
npm run lint         # eslint --fix
npm run format       # prettier --write "src/**/*.ts" "test/**/*.ts"

npm run test         # jest (unit)
npm run test:watch
npm run test:cov
npm run test:e2e     # jest --config ./test/jest-e2e.json
npm run test:debug
```

Из корня репозитория: `npm run dev:api`, `npm run build:api`, `npm run lint:api`, `npm run format:api`, `npm run test:api`.

## Соглашения

- Модульная структура NestJS: каждая фича — module/controller/service, регистрируется в `app.module.ts` (или в своём модуле, импортируемом туда).
- Unit-тесты — `*.spec.ts` рядом с исходником (см. `app.controller.spec.ts`), запускаются через jest c `rootDir: src` (см. секцию `jest` в `package.json`).
- Линтер: typescript-eslint (`recommendedTypeChecked`) + prettier как eslint-правило. В конфиге отключено `@typescript-eslint/no-explicit-any` и понижены до warn `no-floating-promises`/`no-unsafe-argument` — учитывай это при добавлении кода.
- `dist/` — билд-артефакт, не редактировать вручную.
- Docker: dev-запуск описан в `Dockerfile.dev` и в корневом `docker-compose.yml` (сервис `api`, порт хоста 3001 → порт контейнера 3000).

## Поддержание документации в актуальном состоянии

Если меняешь архитектуру `apps/api` — появляются новые модули/контроллеры/сервисы, меняется структура `src/`, набор npm-скриптов, конфигурация NestJS/eslint/jest и т.п. — обнови этот файл в том же изменении. Устаревшая документация (пути, команды, соглашения, которых уже нет в коде) не допускается — считай задачу незавершённой, пока `CLAUDE.md` не приведён в соответствие с фактическим состоянием кода. Изменения, затрагивающие весь монорепозиторий (не только `api`), отражай также в корневом `CLAUDE.md`.
