# CLAUDE.md — apps/web

Next.js фронтенд (App Router, React 19, TypeScript). Часть монорепозитория — общие сведения (Docker, скиллы, соглашения) см. в корневом `CLAUDE.md`.

## Ориентиры

- `src/app/` — App Router: `layout.tsx`, `providers.tsx`, `globals.css`, страницы `auth/login`, `auth/register`, `meetings/[meetingId]`. Общая обвязка страниц входа/регистрации — `auth-layout.tsx`.
- `src/lib/` — `api.ts` (`apiPost`/`apiGet`/`apiDelete`/`apiUrl`), `access-token.ts` (cookie с JWT), `meeting-detail.ts`, `meeting-file-upload.ts`, валидация форм.
- Tailwind CSS v4 через `@tailwindcss/postcss`, ESLint — `eslint-config-next`, алиас `@/*` → `./src/*`.
- Команды (`dev`, `build`, `lint`, `format`) — в `apps/web/package.json`; из корня те же действия как `dev:web`, `build:web`, `lint:web`, `format:web`, всегда внутри контейнера.

## Соглашения

- TypeScript strict — не глуши проверки точечными `any`/`@ts-ignore`. Импорты из `src` — через `@/*`.
- Следовать `eslint-config-next` — не отключать правила без причины.

### HeroUI и стили

- UI — **HeroUI v3** (`@heroui/react` + `@heroui/styles`) поверх Tailwind v4 и React Aria. Отличия от v2, на которые легко наступить: провайдер не нужен, компоненты составные (`Card.Header`/`Card.Title`, не `<Card title="..." />`), обработчик нажатия — `onPress`, не `onClick`, варианты семантические (`primary`/`secondary`/`danger`/`ghost`/`outline`), а не «по цвету». Документация компонента: `heroui.com/docs/react/components/<component>.mdx`.
- Стили — Tailwind-утилиты + BEM-классы HeroUI; CSS Modules/CSS-in-JS не используются. `globals.css` = `@import '@heroui/styles'` (подтягивает и Tailwind) + маппинг шрифтов через `@theme inline` + точечные правки темы.
- Переопределения HeroUI — в `@layer components`, не `base` (порядок слоёв: `theme, base, components, utilities`; токены темы — в `theme`).
- Уже переопределено намеренно, не откатывай: рамка полей ввода (`--field-border-width/-border`) — по умолчанию HeroUI отличает поле от фона только заливкой `--field-background`, совпадающей с `--surface`, и внутри карточки поле сливалось с фоном (нужен контраст ≥3:1, WCAG 1.4.11); высота поля `min-h-11 md:min-h-10` вместо фиксированных 36px — не хватало до тач-таргета 44px на телефоне, а на десктопе поле было ниже соседней кнопки.
- Тема — `next-themes` в `providers.tsx` (`attribute={['class','data-theme']}`, системная по умолчанию): HeroUI переключает палитру по классу `light`/`dark` на `<html>`, отсюда `suppressHydrationWarning`. Там же `RouterProvider` из `@heroui/react` (без него `href`-компоненты HeroUI перезагружают страницу вместо next-навигации) и `Toast.Provider` (после него `toast(...)` работает из любого клиентского компонента).

### Работа с API

- Бэкенд вызывается **только с сервера** (server actions / серверные компоненты) через `src/lib/api.ts`. Адрес — `API_URL` (`http://api:3000` в compose, из браузера недоступен). `apiGet`/`apiDelete` требуют `accessToken` для маршрутов под `JwtAuthGuard`.
- Access-токен из `POST /auth/register`/`login` — в httpOnly-cookie (`access-token.ts`): `getAccessToken()` для `Authorization: Bearer`, `getSession()` читает `{ userId, email }` из payload JWT **без проверки подписи** (её всё равно проверяет бэкенд) — для приветствия и сравнения с `Meeting.organizerId`, `clearAccessToken()` — для выхода.
- Скачивание файла — через собственный Route Handler `meetings/[meetingId]/files/[fileId]/route.ts`, не напрямую на бэкенд: браузеру нужен обычный `href`, а бэкенд вызывается только с сервера. Хендлер проксирует запрос с `Authorization` из cookie и стримит ответ с оригинальными `Content-Type`/`Content-Disposition`/`Content-Length`.
- **Единственное исключение из «только с сервера»** — загрузка файла (`file-upload-form.tsx` + `meeting-file-upload.ts`): запрос идёт браузер→API напрямую через `XMLHttpRequest` (не `fetch` — только у него есть `upload.onprogress`). Поэтому `page.tsx` передаёт `accessToken` клиентскому компоненту пропом (единственное такое место в проекте), а адрес — `NEXT_PUBLIC_API_URL` (порт хоста, а не docker-имя сервиса).
- Лимит размера и mime-типы в `meeting-file-upload.ts`, как и валидация форм в `auth-credentials.ts`, дублируют бэкенд намеренно — это UI-подсказка (по не всегда надёжному `file.type`), а не замена серверной проверки. При изменении лимитов на бэкенде синхронизируй.
- `lib/meetings.ts` — **заглушка** с захардкоженными встречами для главной страницы, а не реальный вызов бэкенда; `lib/meeting-detail.ts` — настоящие `GetMeeting`/`ListMeetingFiles`/`DeleteMeetingFile`.
- Страница встречи — серверный компонент: редирект неаутентифицированных на `/auth/login`, при `403`/`404` карточка-состояние вместо страницы. Удаление файла доступно только организатору, после успеха — `toast.success(...)` + `router.refresh()`, чтобы серверный компонент перечитал список без отдельного клиентского состояния.

### Формы

- `useActionState` + server action; ошибки — в `fieldErrors`/общей ошибке через `FieldError`/`Alert`. Ошибку конкретного поля (например, занятый e-mail — 409) клади в `fieldErrors`, не в общее сообщение. Общий `401` логина одинаков для неверного пароля и незнакомого e-mail — такая ошибка всегда общая (`Alert`), не привязана к полю.
- `Form` из HeroUI — `validationBehavior="aria"`, `isInvalid`/`FieldError` вручную: иначе `FieldError` не показывает нативные сообщения, а react-aria гасит браузерную подсказку, и пользователь не видит ничего. Отправку невалидной формы блокирует `onSubmit`.
- Поля контролируемые, action вызывается вручную из `onSubmit` (`startTransition(() => formAction(formData))`), а **не** через `action={formAction}` — иначе React после ответа сбрасывает форму, react-aria следом обнуляет контролируемые значения, и пароль исчезает вместе с ошибкой. Форма без JS не работает.
- Общие ошибки — в постоянном контейнере `role="alert"` (`empty:hidden`); после ошибки фокус программно уходит на первое проблемное поле (иначе остаётся на кнопке и скринридер молчит). Экран успеха заменяет форму вместе с заголовком и берёт фокус на свой `h1`.
- У каждого поля постоянный `Description` — HeroUI сам подменяет его на `FieldError` при ошибке, поэтому строка сообщения не дёргает вёрстку. Не заменяй условным рендером.
- Новую auth-страницу добавляй через `AuthLayout`, а не копированием разметки; `/auth/login` и `/auth/register` редиректят авторизованных на `/`.

## Проверка UI-изменений (обязательно)

Изменение UI нельзя считать выполненным без визуальной проверки в браузере — статического чтения диффа недостаточно.

1. Скилл `ui-ux-pro-max` — до и/или после правок; сверяй итог с его рекомендациями, не только с личным вкусом.
2. Playwright MCP (`mcp__playwright__browser_*`) — подними окружение (`docker compose up -d`), открой `http://localhost:3000`, проверяй через снапшоты доступности (`browser_snapshot`), скриншоты и реальные взаимодействия. Не пропускать даже при уверенности в вёрстке.

Чек-лист: обе темы; мобильная и десктопная ширина (`browser_resize`, брейкпоинт `md`); hover / focus с клавиатуры / disabled / загрузка / ошибка / успех; отправка невалидной формы с ответом бэкенда (сообщения под полями, без скачков вёрстки); чистая консоль (`browser_console_messages`).

Найденные дефекты чини сразу и перепроверяй тем же способом. Если проверить не удалось (например, окружение не поднимается) — прямо скажи об этом, а не выдавай изменение за проверенное. Скриншоты сохраняй в `screenshot/` в корне репозитория.
