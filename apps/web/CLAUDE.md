@AGENTS.md

# CLAUDE.md — apps/web

Next.js фронтенд (App Router, React 19, TypeScript). Часть монорепозитория — общие сведения см. в корневом `CLAUDE.md`.

## Важно

Строка `@AGENTS.md` выше подключает `apps/web/AGENTS.md` — файл, который перегенерируется командой `next dev` и предупреждает, что используемая версия Next.js может ломать привычные API/конвенции. Перед правками читай актуальный гайд в `node_modules/next/dist/docs/` и не удаляй импорт `@AGENTS.md` из этого файла.

## Структура

```
apps/web/
├── src/
│   └── app/           — App Router: layout.tsx, page.tsx, globals.css, page.module.css
├── public/            — статические файлы
├── next.config.ts
├── eslint.config.mjs  — eslint-config-next (core-web-vitals + typescript)
└── tsconfig.json      — алиас "@/*" -> "./src/*"
```

## Команды (внутри apps/web)

```bash
npm run dev      # next dev
npm run build    # next build
npm run start    # next start (production)
npm run lint     # eslint
npm run format   # prettier --write "src/**/*.{ts,tsx}"
```

Из корня репозитория те же действия доступны как `npm run dev:web`, `npm run build:web`, `npm run lint:web`, `npm run format:web`.

## Соглашения

- TypeScript strict mode включён — не отключать проверки точечными `any`/`@ts-ignore` без необходимости.
- Импорты из `src` — через алиас `@/*`.
- Стили — CSS Modules (`*.module.css`) и `globals.css`; отдельного CSS-in-JS решения в проекте нет.
- Следовать `eslint-config-next` (core-web-vitals + typescript) — не отключать правила без причины.
- Docker: dev-запуск описан в `Dockerfile.dev` и в корневом `docker-compose.yml` (сервис `web`, порт 3000).

## Поддержание документации в актуальном состоянии

Если меняешь архитектуру `apps/web` — структуру каталогов внутри `src/`, набор npm-скриптов, ключевые зависимости (Next.js, React, роутинг), подход к стилям/состоянию и т.п. — обнови этот файл в том же изменении. Устаревшая документация (пути, команды, соглашения, которых уже нет в коде) не допускается — считай задачу незавершённой, пока `CLAUDE.md` не приведён в соответствие с фактическим состоянием кода. Изменения, затрагивающие весь монорепозиторий (не только `web`), отражай также в корневом `CLAUDE.md`.
