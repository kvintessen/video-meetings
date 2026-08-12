# CLAUDE.md — apps/web

Next.js фронтенд (App Router, React 19, TypeScript). Часть монорепозитория — общие сведения см. в корневом `CLAUDE.md`.

## Структура

```
apps/web/
├── src/
│   ├── app/            — App Router: layout.tsx, page.tsx (главная — гость/авторизован),
│   │                     providers.tsx, globals.css, icons.tsx, auth-layout.tsx (обвязка
│   │                     страниц входа/регистрации), guest-cta.tsx (клиентские CTA
│   │                     гостя, роутинг через onPress), logout-action.ts
│   │   ├── auth/login/, auth/register/  — page.tsx + клиентская форма + actions.ts
│   │   └── meetings/[meetingId]/ — page.tsx (серверный компонент: GetMeeting +
│   │       ListMeetingFiles, редирект неаутентифицированных на /auth/login, состояния
│   │       «нет доступа»/«не найдена»), meeting-file-list.tsx (имя, тип, размер, автор,
│   │       дата, скачивание), delete-file-button.tsx (клиент, AlertDialog, только у
│   │       организатора, router.refresh() после успеха), file-upload-form.tsx (клиент,
│   │       drag-and-drop + fallback-диалог, категория RECORDING/ATTACHMENT, прогресс —
│   │       см. «Загрузка файлов»), actions.ts (deleteMeetingFileAction),
│   │       files/[fileId]/route.ts (Route Handler — стримит файл от бэкенда, см.
│   │       «Работа с API»)
│   └── lib/            — api.ts (apiPost/apiGet/apiDelete/apiUrl), access-token.ts
│                          (cookie с JWT, getAccessToken/getSession), auth-credentials.ts
│                          (валидация), meetings.ts (заглушка для главной),
│                          meeting-detail.ts (реальные GetMeeting/ListMeetingFiles/
│                          DeleteMeetingFile), meeting-file-upload.ts (прямая загрузка
│                          браузер→API через XMLHttpRequest)
├── public/
├── next.config.ts
├── postcss.config.mjs — @tailwindcss/postcss (Tailwind CSS v4)
├── eslint.config.mjs  — eslint-config-next (core-web-vitals + typescript)
└── tsconfig.json       — алиас "@/*" -> "./src/*"
```

## Команды (внутри apps/web)

```bash
npm run dev      # next dev
npm run build    # next build
npm run start    # next start (production)
npm run lint     # eslint
npm run format   # prettier --write "src/**/*.{ts,tsx}"
```

Из корня — те же действия как `dev:web`, `build:web`, `lint:web`, `format:web`.

## Соглашения

- TypeScript strict — не глуши проверки точечными `any`/`@ts-ignore`.
- Импорты из `src` — через алиас `@/*`.
- UI — **HeroUI v3** (`@heroui/react`+`@heroui/styles`) поверх Tailwind CSS v4 и React Aria: провайдер не нужен (отличие v3 от v2), компоненты составные (`Card.Header`/`Card.Title`, не плоские пропы вида `<Card title="..." />`), обработчик нажатия — `onPress`, не `onClick`, варианты семантические (`primary`/`secondary`/`danger`/`ghost`/`outline`), не «по цвету». Документация по компоненту: `heroui.com/docs/react/components/<component>.mdx`.
- Стили — Tailwind-утилиты + BEM-классы HeroUI. `globals.css` = `@import '@heroui/styles'` (подтягивает и сам Tailwind) + маппинг шрифтов через `@theme inline` + точечные правки темы. CSS Modules/CSS-in-JS не используются.
  - Полям ввода возвращена рамка (`--field-border-width/-border`): по умолчанию HeroUI отличает поле от фона только заливкой `--field-background`, а она совпадает с `--surface` — внутри карточки поле сливалось с фоном. Контраст ≥3:1 в обеих темах (WCAG 1.4.11).
  - Высота поля приведена к шкале кнопок (`min-h-11 md:min-h-10`) — была фиксированная 36px: на телефоне не хватало до тач-таргета 44px, на десктопе поле было ниже соседней кнопки.
  - Переопределения HeroUI — в `@layer components`, не `base` (слои: `theme, base, components, utilities`, токены темы — в `theme`).
- Тема — `next-themes` в `providers.tsx` (`attribute={['class','data-theme']}`, системная по умолчанию) — HeroUI переключает палитру по классу `light`/`dark` на `<html>`, поэтому там `suppressHydrationWarning`. Там же `RouterProvider` из `@heroui/react` (иначе `href`-компоненты HeroUI перезагружают страницу вместо next-навигации) и `Toast.Provider` (после него `toast(...)`/`toast.success(...)` работает из любого клиентского компонента без своего провайдера, см. `delete-file-button.tsx`).

### Работа с API

- Бэкенд вызывается **только с сервера** (server actions/серверные компоненты) через `src/lib/api.ts` (`apiPost`/`apiGet`/`apiDelete`, `apiUrl()` — для сырого `fetch`, например стрим файла). Адрес — `API_URL` (`http://api:3000` в compose, недоступен из браузера). CORS на бэкенде (`CORS_ORIGIN`) — задел на будущее, сегодняшнему серверному вызову не нужен. `apiGet`/`apiDelete` требуют `accessToken` для маршрутов под `JwtAuthGuard`.
- Access-токен из `POST /auth/register`/`login` — в httpOnly-cookie (`access-token.ts`): `getAccessToken()` для `Authorization: Bearer`, `getSession()` читает `{userId, email}` из payload JWT без проверки подписи (её всё равно проверяет бэкенд) — для приветствия и сравнения с `Meeting.organizerId`, `clearAccessToken()` — для выхода.
- Страница встречи (`meetings/[meetingId]/page.tsx`, серверный компонент) — редирект неаутентифицированных на `/auth/login`, при `403`/`404` карточка-состояние вместо страницы, иначе `meeting-file-list.tsx` (email резолвится по `uploadedById` через `meeting.participants`). Организатор видит `delete-file-button.tsx` — после удаления `toast.success(...)` + `router.refresh()`, чтобы серверный компонент перечитал список без отдельного клиентского состояния.
- Скачивание файла — через собственный Route Handler `files/[fileId]/route.ts`, не напрямую на бэкенд: браузеру нужен обычный `href`, а бэкенд вызывается только с сервера. Хендлер проксирует запрос с `Authorization` из cookie и стримит ответ с оригинальными заголовками `Content-Type`/`Content-Disposition`/`Content-Length`.
- Загрузка файла (`file-upload-form.tsx` + `meeting-file-upload.ts`) — единственное исключение из «только с сервера»: запрос идёт браузер→API напрямую через `XMLHttpRequest` (не `fetch` — только у него есть `upload.onprogress` для прогресса). Поэтому `page.tsx` передаёт `accessToken` клиентскому компоненту пропом (единственное такое место в проекте), адрес бэкенда — `NEXT_PUBLIC_API_URL` (доступен в браузере, порт хоста, а не docker-имя сервиса). `meeting-file-upload.ts` дублирует лимит размера и mime-типы по категориям (см. `MEETING_FILE_MAX_SIZE_BYTES`/`MEETING_FILE_ALLOWED_*_MIME_TYPES` в `apps/api/CLAUDE.md`) только как UI-подсказку (по `file.type`, не всегда надёжному) — не замену серверной проверки.
- Валидация форм в `auth-credentials.ts` дублирует DTO бэкенда — тоже подсказка: server action проверяет данные ещё раз.

### Формы

- `useActionState` + server action; ошибки — в `fieldErrors`/общей ошибке через `FieldError`/`Alert`. Ошибку конкретного поля (например, занятый e-mail — 409) — в `fieldErrors`, не общим сообщением.
- `Form` из HeroUI — `validationBehavior="aria"`, `isInvalid`/`FieldError` вручную: иначе `FieldError` не показывает нативные сообщения, а react-aria гасит браузерную подсказку — пользователь не видит ничего. Отправку невалидной формы блокирует `onSubmit`.
- Поля контролируемые, action вызывается вручную из `onSubmit` (`startTransition(() => formAction(formData))`), не через `action={formAction}` — иначе React после ответа сбрасывает форму и react-aria следом обнуляет контролируемые значения (пароль пропал бы вместе с ошибкой). Форма без JS не работает.
- Общие ошибки — в постоянном контейнере `role="alert"` (`empty:hidden`); после ошибки фокус программно уходит на первое проблемное поле (иначе остаётся на кнопке, скринридер молчит). Экран успеха заменяет форму вместе с заголовком и берёт фокус на свой `h1`.
- У каждого поля — постоянный `Description`: HeroUI сам подменяет его на `FieldError` при ошибке, поэтому строка сообщения не дёргает вёрстку. Не заменяй условным рендером.
- `/auth/register`, `/auth/login` редиректят авторизованных на `/` (`hasAccessToken()`); обе используют `auth-layout.tsx` и `icons.tsx` — новую auth-страницу добавляй через `AuthLayout`, не копированием разметки.
- `POST /auth/login` возвращает одинаковый `401` на неверный пароль и незнакомый e-mail — ошибка всегда общая (`Alert`), не привязана к полю.

### Прочее

- Главная (`page.tsx`) — один маршрут: с сессией — приветствие и последние встречи (`lib/meetings.ts`, заглушка), кнопка выхода (`form action={logoutAction}`); без сессии — карточка-приглашение (`guest-cta.tsx`, клиент — HeroUI `Button` не умеет `href`, переход через `useRouter().push()`).
- Следовать `eslint-config-next` — не отключать правила без причины.
- Docker: `Dockerfile.dev` + сервис `web` в корневом `docker-compose.yml` (порт 3000).

## Скиллы

Использовать по назначению, не дожидаясь явной просьбы (см. также таблицу в корневом `CLAUDE.md`):

- **`heroui-react`** — любая работа с компонентами HeroUI v3 (вёрстка, установка, темизация, документация) — API меняется между мажорами, не полагайся на память.
- **`vercel-react-best-practices`** — написание/ревью/рефакторинг React/Next.js кода.
- **`ui-ux-pro-max`** — обязателен в «Проверка UI-изменений» ниже.

## Проверка UI-изменений (обязательно)

Любое изменение UI нельзя считать выполненным без визуальной проверки в браузере — статического чтения диффа недостаточно.

1. Скилл `ui-ux-pro-max` — до и/или после правок; сверяй итог с его рекомендациями, не только с личным вкусом.
2. Playwright MCP (`.mcp.json`, `mcp__playwright__browser_*`) — подними окружение (`docker compose up -d`), открой `http://localhost:3000`. Навигация, снапшот доступности (`browser_snapshot`), скриншоты, взаимодействие (`browser_click`/`type`/`fill_form`). Не пропускать даже при уверенности в вёрстке — только реальный рендер подтверждает результат.

Чек-лист: обе темы; мобильная/десктопная ширина (`browser_resize`, брейкпоинт `md`); hover/focus (клавиатура)/disabled/загрузка/ошибка/успех; отправка невалидной формы с ответом бэкенда (сообщения под полями, без скачков вёрстки); чистая консоль (`browser_console_messages`).

Найденные дефекты чини сразу и перепроверяй тем же способом. Если проверить не удалось (например, окружение не поднимается) — прямо скажи об этом, а не выдавай изменение за проверенное.

## Поддержание документации в актуальном состоянии

Меняешь архитектуру `apps/web` (структуру `src/`, npm-скрипты, ключевые зависимости, подход к стилям/состоянию) — обнови этот файл в том же изменении; устаревшая документация — незавершённая задача. Изменения, затрагивающие весь монорепозиторий, отражай также в корневом `CLAUDE.md`.

Все скриншоты сохраняй в папку /screenshot
