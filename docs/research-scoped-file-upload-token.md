# Research: Scoped File Upload Token

**План**: docs/plan-scoped-file-upload-token.md
**PRD**: docs/prd-scoped-file-upload-token.md
**Дата:** 2026-08-12

Ресерч отвечает на вопрос «как именно реализовать» каждую фазу плана поверх
фактического кода репозитория (guard'ы, CQRS-конвенции, DI-паттерн
реэкспорта провайдеров), а не переформулирует план. Ссылки на файлы — по
состоянию репозитория на дату ресерча.

## Итог (TL;DR)

- **Payload**: `{ sub, meetingId, scope: 'file-upload' }`, без `email`.
  Подписывать тем же `JwtService`/секретом, что и основной access-токен,
  просто с другим `expiresIn` на конкретный вызов `signAsync` — заводить
  второй секрет/`JwtModule` не нужно (см. «Подпись токена»).
- **Guard'ы**: не связка `JwtAuthGuard` + `MeetingParticipantGuard` с
  дополнительной проверкой поверх, а **два независимых изменения**:
  1. `JwtAuthGuard` отклоняет любой токен, у которого в payload есть
     `scope` (401) — это единая точка защиты для _всех_ остальных
     маршрутов, включая будущие, без точечного опта в каждом guard'е.
  2. Новый `UploadTokenGuard`, не завязанный на `JwtAuthGuard`, — сам
     проверяет подпись/`exp`, `scope === 'file-upload'` и совпадение
     `meetingId` из токена с `:meetingId` из пути; заменяет собой
     `@UseGuards(JwtAuthGuard, MeetingParticipantGuard)` на `POST
.../files`. Participant-проверка **не дублируется** в этом guard'е —
     она уже сделана один раз при выдаче токена (см. «Guard'ы»).
- **Выдача токена**: `POST /meetings/:meetingId/upload-token` —
  естественное место — `MeetingsController` (уже владеет префиксом
  `meetings/:meetingId/*`), сервис подписи — `UploadTokenService` в
  `auth/` (парный `AccessTokenService`), команда/запрос — `Query` в
  `meetings/queries/`, потому что выдача токена не меняет состояние.
- **Frontend**: новая server action, вызываемая **напрямую как функция**
  из клиентского компонента непосредственно перед `uploadMeetingFile(...)`
  (не через `action={formAction}` на форме) — Next.js App Router это
  поддерживает без танцев с `<form>`. `apiPost` в `src/lib/api.ts` сейчас
  не принимает `accessToken` — понадобится небольшое расширение сигнатуры.
- **XSS-аудит** (Фаза 4) уже проведён в рамках этого ресерча по факту
  чтения всех перечисленных в PRD файлов: небезопасных вставок в DOM не
  найдено, см. «Аудит XSS».

## 1. Дизайн upload-токена

### 1.1 Payload

```ts
export const UPLOAD_TOKEN_SCOPE = 'file-upload' as const;

export interface UploadTokenPayload {
  sub: string; // id пользователя — совпадает по смыслу с JwtPayload.sub
  meetingId: string;
  scope: typeof UPLOAD_TOKEN_SCOPE;
}
```

`email` не нужен — upload-flow нигде не читает e-mail из токена
(`FilesController.upload` использует только `user.sub`, см.
`apps/api/src/files/files.controller.ts:106-122`). Не включать лишнее
поле — меньше поверхность для путаницы с обычным `JwtPayload`.

Тип `scope` как строковый литерал (`'file-upload' as const`), а не enum —
единственное значение уже используется как discriminant в guard'ах
(п. 2), заводить `enum` ради одного значения избыточно.

### 1.2 TTL

- Новая переменная окружения `UPLOAD_TOKEN_EXPIRES_IN` — тот же формат,
  что `JWT_EXPIRES_IN` (строка `ms`-формата: `'5m'` и т.п.), задаётся в
  `.env`/`.env.example`/`.env.test`/`docker-compose.yml` (сервис `api`) —
  по аналогии с `MEETING_FILE_MAX_SIZE_BYTES` и остальными env-лимитами
  файлового модуля (см. `apps/api/CLAUDE.md`, раздел «Файлы встречи»).
- Рекомендуемое значение по умолчанию — **5 минут**. Обоснование:
  - Фаза 3 плана явно требует запрашивать токен _непосредственно перед_
    загрузкой (не хранить его в `page.tsx` пропом), поэтому TTL не должен
    покрывать «жизнь страницы» — только зазор между выдачей и стартом
    конкретной загрузки (сетевые задержки, время на выбор файла в уже
    открытом диалоге).
  - Долгая загрузка большого файла (до 500 МБ, см.
    `MEETING_FILE_MAX_SIZE_BYTES` в `apps/web/src/lib/meeting-file-upload.ts:24`)
    не проблема: `UploadTokenGuard` проверяет токен один раз при входе
    запроса (до того, как `MeetingFileInterceptor` начинает читать тело
    через `multer`, см. «Guard'ы vs Interceptor» ниже) — `exp` не
    перепроверяется в процессе стриминга тела, так что 5 минут не режут
    сам аплоуд, только время до его старта.
  - Короче основного access-токена (1 час по умолчанию,
    `ACCESS_TOKEN_MAX_AGE_SECONDS` в `apps/web/src/lib/access-token.ts:7`) —
    удовлетворяет критерию готовности Фазы 1.

### 1.3 Подпись токена: тот же секрет или отдельный?

Рассмотрены два варианта.

**Вариант A (рекомендуется) — тот же `JwtService`/секрет `JWT_SECRET`.**
`AccessTokenService.issue` вызывает `this.jwt.signAsync(payload)` без
опций — глобальный `expiresIn` берётся из `JwtModule.registerAsync` (см.
`apps/api/src/auth/auth.module.ts:16-27`). `JwtService.signAsync`
принимает второй аргумент, переопределяющий `signOptions`, в том числе
`expiresIn`, на конкретный вызов — этого достаточно, чтобы выдать
токен с другим TTL без нового `JwtModule`/секрета:

```ts
this.jwt.signAsync(payload, { expiresIn: this.uploadTtl });
```

**Вариант B — отдельный секрет** (второй `JwtModule.registerAsync` с
своим `UPLOAD_TOKEN_SECRET`, свой `JwtService`, инжектируемый как
дополнительный провайдер).

Выбран **вариант A**. Компрометация `JWT_SECRET` в этой модели уже
компрометирует всё (в проекте один секрет на все токены, `.env`), так что
второй секрет не защищает от этого сценария. Атака, которую конкретно
описывает PRD — кража upload-токена через XSS на странице встречи, — не
имеет отношения к секрету вообще: у атакующего и так на руках валидный
подписанный токен здесь и сейчас, он украл его как «уже подписанное
значение», не подобрал секрет и не создал токен сам. Единственное, что
защищает от злоупотребления украденным токеном — это то, _какие claims_ в
нём есть и _кто их проверяет_ (guard'ы), не то, каким секретом он
подписан. Отдельный секрет добавляет обязанность управлять/ротировать ещё
одним значением ради защиты от угрозы, которую он не покрывает — это
чистый минус к вариантам A/B без выигрыша под конкретную модель угроз
PRD. Если в будущем понадобится независимая инвалидация upload-токенов
без инвалидации access-токенов (например, отдельный `kid`/ротация) —
это отдельная задача вне текущего скоупа.

## 2. Guard'ы: архитектура и семантика кодов

### 2.1 Почему не «MeetingParticipantGuard + ещё одна проверка scope сверху»

Плана-буквально читаемый вариант («добавить guard, проверяющий claims
upload-токена... и заменить им связку JwtAuthGuard + MeetingParticipantGuard»)
можно реализовать двумя способами:

- (a) Один составной guard, который сам делает всё: верифицирует JWT,
  проверяет `scope`+`meetingId`, **и** заново читает встречу из БД, чтобы
  перепроверить участие (дублируя `MeetingParticipantGuard`).
- (b) Guard, который доверяет тому, что участие уже было проверено **при
  выдаче** токена (тем самым `MeetingParticipantGuard`, но на эндпоинте
  `POST .../upload-token`, а не на `POST .../files`), и на самом
  `POST .../files` только проверяет подпись/`scope`/`meetingId` —
  без обращения к БД.

Выбран **(b)** — токен здесь используется как _capability token_: право
уже проверено один раз при выдаче и закодировано в самом токене
(`meetingId` claim). Перепроверка участия на каждой загрузке — это
дополнительный round-trip в БД без выигрыша в безопасности, так как
единственный способ получить валидный upload-токен для встречи — уже
пройти `MeetingParticipantGuard` на эндпоинте выдачи. Расходится с
«участник вышел из встречи между выдачей и загрузкой» — но: а) TTL
токена — минуты, б) в текущем API вообще нет операции «убрать участника»
(`meetings.repository.ts`/`add-participant` — только добавление), так что
риск на сегодня нулевой, а если такая операция появится в будущем — это
станет явным компромиссом, который можно будет пересмотреть отдельно
(например, TTL ещё короче или добавить точечную проверку).

### 2.2 `JwtAuthGuard`: универсальное отклонение scoped-токенов

Вместо того, чтобы точечно добавлять «и ещё явно отклонять upload-токен»
в каждый существующий guard/маршрут (что легко забыть на новом
маршруте — а `JwtAuthGuard` в проекте принципиально навешивается вручную
на каждом защищённом роуте, глобального guard'а нет, см.
`apps/api/CLAUDE.md`, раздел «JwtAuthGuard и @CurrentUser»), логичнее
использовать тот факт, что `JwtAuthGuard` — **единственная** точка
аутентификации всех остальных маршрутов, и научить его отклонять любой
токен с claim'ом `scope`:

```ts
// apps/api/src/auth/guards/jwt-auth.guard.ts
const payload = await this.jwt.verifyAsync<Record<string, unknown>>(token);

if (typeof payload.scope === 'string') {
  throw new UnauthorizedException(
    'Токен с ограниченной областью действия здесь не принимается',
  );
}

request.user = payload as JwtPayload;
```

Это защищает _все текущие и будущие_ маршруты, навешивающие
`JwtAuthGuard`, без изменений на их стороне — соответствует критерию
готовности Фазы 2 («любой другой защищённый маршрут отклоняет
upload-токен») буквально везде, а не только в перечисленном в плане
списке. Проверка построена на _отсутствии_ поля `scope` у обычного
`JwtPayload` (`{ sub, email }`, см. `apps/api/src/auth/dto/auth-response.dto.ts`),
а не на конкретном значении — так что не привязана к строке
`'file-upload'` и не требует от `auth` модуля знать о файлах.

### 2.3 `UploadTokenGuard`: новый, независимый от `JwtAuthGuard`

Раз `JwtAuthGuard` теперь глобально отклоняет scoped-токены, новый guard
не может быть \"`JwtAuthGuard` + что-то ещё\" в `@UseGuards(...)` — он
должен сам верифицировать токен. Предлагаемое расположение:
`apps/api/src/auth/guards/upload-token.guard.ts` (рядом с
`jwt-auth.guard.ts` — тот же тип ответственности: верификация JWT из
`Authorization: Bearer`), экспортируется из `AuthModule`, переобъявляется
провайдером в `FilesModule` — тем же паттерном, что уже используется для
`JwtAuthGuard`/`MeetingParticipantGuard`/`MeetingOrganizerGuard` (см.
`apps/api/src/files/files.module.ts:17-34`).

```ts
export interface UploadAuthenticatedRequest extends Request {
  uploadToken: UploadTokenPayload;
}

@Injectable()
export class UploadTokenGuard implements CanActivate {
  constructor(private readonly uploadTokens: UploadTokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<UploadAuthenticatedRequest>();
    const token = extractBearerToken(request); // тот же хелпер, что в JwtAuthGuard

    if (!token) {
      throw new UnauthorizedException('Требуется upload-токен');
    }

    const payload = await this.uploadTokens.verify(token); // 401 внутри, если подпись/exp/scope не сходятся

    const meetingId = request.params.meetingId as string;
    if (payload.meetingId !== meetingId) {
      throw new ForbiddenException('Upload-токен выдан для другой встречи');
    }

    request.uploadToken = payload;
    return true;
  }
}
```

`UploadTokenService.verify` инкапсулирует и `jwt.verifyAsync`, и проверку
`scope === UPLOAD_TOKEN_SCOPE`, бросая `UnauthorizedException` при любом
несовпадении (невалидная подпись, истёкший `exp` — стандартная проверка
`jsonwebtoken`, как и в `JwtAuthGuard` сегодня; неверный `scope` —
это означает, что кто-то подсунул обычный access-токен на upload-роут).

**Семантика кодов** (соответствует уже принятой в проекте логике
`MeetingParticipantGuard`: 401 — «это вообще не тот credential», 403 —
«credential правильного типа, но не для этого ресурса»):

| Ситуация                                                                    | Код |
| --------------------------------------------------------------------------- | --- |
| Нет заголовка/невалидный формат                                             | 401 |
| Невалидная подпись / истёк `exp`                                            | 401 |
| Валидный токен, но без `scope: 'file-upload'` (в т.ч. обычный access-токен) | 401 |
| Валидный upload-токен, но `meetingId` не совпадает с `:meetingId` из пути   | 403 |

Это закрывает все перечисленные в плане (Фаза 2) и PRD кейсы: чужая
встреча → 403, истёкший токен → 401, использование на другом
роуте → 401 (через `JwtAuthGuard`, п. 2.2).

`@UseGuards(JwtAuthGuard, MeetingParticipantGuard)` на `POST
meetings/:meetingId/files` заменяется на `@UseGuards(UploadTokenGuard)`.
`MeetingFileInterceptor` (см. `apps/api/src/files/interceptors/meeting-file.interceptor.ts`)
не трогает `request.user`, поэтому порядок «Guards → Interceptors»
в NestJS (guard всегда отрабатывает раньше) гарантирует, что
`request.uploadToken` уже заполнен к моменту, когда интерцептор и хендлер
выполняются — можно безопасно читать его в контроллере.

### 2.4 Контроллер: `@CurrentUploadToken()` вместо `@CurrentUser()`

`FilesController.upload` сейчас берёт `user.sub` через `@CurrentUser()`
(`apps/api/src/files/files.controller.ts:106`), который читает
`request.user`, положенный `JwtAuthGuard`. Так как upload-роут больше не
проходит через `JwtAuthGuard`, `request.user` там не будет заполнен —
нужен отдельный параметр-декоратор:

```ts
export const CurrentUploadToken = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): UploadTokenPayload =>
    ctx.switchToHttp().getRequest<UploadAuthenticatedRequest>().uploadToken,
);
```

рядом с `apps/api/src/auth/decorators/current-user.decorator.ts`. Не
переиспользовать `@CurrentUser()`/тип `JwtPayload` для upload-токена —
семантически это разные вещи (пользователь целиком vs узкое право на
одну операцию), смешение типов заставило бы `JwtPayload` либо врать
(поле `email`, которого в upload-токене нет), либо обрасти опциональными
полями, размывая контракт, на который сегодня опираются все остальные
контроллеры.

## 3. Размещение по модулям (CQRS-конвенция проекта)

Проектная конвенция: «новая операция = новая пара команда/запрос +
обработчик» (`apps/api/CLAUDE.md`, раздел «Авторизация и пользователи»).
Выдача upload-токена не мутирует состояние (ничего не пишет в БД) — это
**запрос** (`Query`), не команда, по аналогии с `GetMeetingQuery`.

- `apps/api/src/auth/upload-token.service.ts` — `UploadTokenService`
  (`issue(meetingId, userId): Promise<{ token: string; expiresAt: Date }>`,
  `verify(token): Promise<UploadTokenPayload>`), инжектирует `JwtService`
  и `ConfigService` (для `UPLOAD_TOKEN_EXPIRES_IN`) — прямой аналог
  `AccessTokenService`. Регистрируется и экспортируется в
  `AuthModule.providers`/`exports` рядом с `AccessTokenService`.
- `apps/api/src/meetings/queries/issue-upload-token.query.ts` +
  `.handler.ts` — `IssueUploadTokenQuery(meetingId, userId)`, обработчик
  вызывает `UploadTokenService.issue`. Регистрируется в
  `MEETINGS_QUERY_HANDLERS`.
- Метод в `MeetingsController` (`apps/api/src/meetings/meetings.controller.ts`):

  ```ts
  @Post(':meetingId/upload-token')
  @UseGuards(JwtAuthGuard, MeetingParticipantGuard)
  async issueUploadToken(
    @CurrentUser() user: JwtPayload,
    @Param('meetingId') meetingId: string,
  ): Promise<UploadTokenResponse> {
    return this.queries.execute(new IssueUploadTokenQuery(meetingId, user.sub));
  }
  ```

  Путь `meetings/:meetingId/upload-token` (не `.../files/upload-token`)
  совпадает буквально с путём из плана и естественно ложится в
  `MeetingsController`, который уже владеет префиксом `meetings` и уже
  использует ту же связку `JwtAuthGuard` + `MeetingParticipantGuard` на
  соседнем `POST :meetingId/participants` (`meetings.controller.ts:61-73`)
  — не нужен ни новый контроллер, ни путь-компромисс под структуру
  `FilesController`.

- `MeetingsModule` уже импортирует `AuthModule` (за `JwtAuthGuard`) —
  добавить `UploadTokenService` в свои `providers` тем же
  реэкспорт-паттерном, что уже применён к `JwtAuthGuard`
  (`meetings.module.ts:28`, комментарий там же объясняет причину:
  провайдер виден через `export`, но для его конструирования нужен
  доступ к зависимости, которая приходит через `imports` этого модуля).
- `FilesModule` импортирует `AuthModule` — добавить `UploadTokenGuard` +
  `UploadTokenService` (нужен `verify` внутри guard'а) в свои
  `providers`, как уже сделано для `JwtAuthGuard`/`MeetingParticipantGuard`/
  `MeetingOrganizerGuard` (`files.module.ts:25-34`). `FilesModule`
  участие в проверке `meetingId` больше не завязано на
  `MeetingsModule.MEETINGS_REPOSITORY` для этого конкретного роута — но
  импорт `MeetingsModule` в `FilesModule` остаётся нужен для остальных
  трёх роутов (`GET`/`GET :fileId`/`DELETE`), которые продолжают
  использовать `MeetingParticipantGuard`/`MeetingOrganizerGuard`
  неизменными.

`UploadTokenResponse` (`{ uploadToken: string; expiresAt: string }`,
`expiresAt` — ISO-строка, тем же паттерном, что `MeetingFile.createdAt` в
`apps/web/src/lib/meeting-detail.ts:35`) — в `apps/api/src/auth/dto/`
рядом с `AuthResponse`/`JwtPayload`, потому что это ответ auth-механизма,
хоть и выдаётся через `meetings`-контроллер.

## 4. Frontend (Фаза 3)

### 4.1 `apiPost` не принимает `accessToken`

`apps/web/src/lib/api.ts:85-87` — `apiPost<T>(path, body)` сегодня **не**
принимает `accessToken` (используется только для `/auth/register`,
`/auth/login`, которым он не нужен — см. комментарий в файле, строка 30:
«не нужен только `/auth/*`»). Для `POST /meetings/:meetingId/upload-token`
понадобится либо расширить `apiPost` необязательным параметром
`accessToken` (симметрично `apiGet`/`apiDelete`), либо завести отдельную
сигнатуру. Расширение существующей функции предпочтительнее — не
плодит вторую реализацию `request()`-обёртки:

```ts
export function apiPost<T>(
  path: string,
  body: unknown,
  accessToken?: string,
): Promise<ApiResult<T>> {
  return request<T>({ method: 'POST', path, body, accessToken });
}
```

(`request()` уже принимает `accessToken` в `RequestOptions` — правка
чисто в сигнатуре `apiPost`, `request` менять не нужно.)

### 4.2 Новая server action

`apps/web/src/app/meetings/[meetingId]/actions.ts` уже содержит
`deleteMeetingFileAction` по нужному паттерну (`'use server'`,
`getAccessToken()`, оборачивает результат в `{ ok, message }`). Добавить
рядом:

```ts
export async function getUploadTokenAction(
  meetingId: string,
): Promise<{ ok: true; uploadToken: string } | { ok: false; message: string }> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    return { ok: false, message: 'Сессия истекла. Войдите снова.' };
  }

  const result = await apiPost<{ uploadToken: string; expiresAt: string }>(
    `/meetings/${meetingId}/upload-token`,
    undefined,
    accessToken,
  );

  return result.ok
    ? { ok: true, uploadToken: result.data.uploadToken }
    : { ok: false, message: result.message };
}
```

### 4.3 Вызов server action напрямую из клиента, не через `<form>`

Ключевое требование плана (Фаза 3): токен нужно запрашивать
_непосредственно перед_ загрузкой, а не передавать пропом из `page.tsx` —
иначе он может протухнуть за то время, что пользователь держит страницу
открытой, прежде чем перетащить файл. В Next.js App Router server actions
не обязаны быть привязаны к `<form action={...}>` — это обычная async
функция, которую можно `await` прямо в обработчике клиентского
компонента (Next бандлит вызов в POST на служебный action-эндпоинт
автоматически). В `file-upload-form.tsx` это встраивается в начало
`handleFile`, перед вызовом `uploadMeetingFile(...)`:

```ts
const handleFile = async (file: File) => {
  setError(null);
  const clientIssue = getClientFileIssue(file, category);
  if (clientIssue) {
    setError(clientIssue);
    return;
  }

  setUploading(true);
  setProgress(0);
  setFileName(file.name);

  const tokenResult = await getUploadTokenAction(meetingId);
  if (!tokenResult.ok) {
    setUploading(false);
    setError(tokenResult.message);
    return;
  }

  uploadMeetingFile({
    meetingId,
    category,
    file,
    uploadToken: tokenResult.uploadToken, // было accessToken
    onProgress: setProgress,
  }).then(/* как сейчас */);
};
```

Компромисс: лишний round-trip (браузер → Next.js server action → API →
обратно) перед стартом каждой загрузки. Он пренебрежимо мал по сравнению
со временем самой загрузки (до 500 МБ) и не отслеживается индикатором
прогресса — прогресс всё равно начинается только с `xhr.upload.onprogress`,
т.е. с этого момента у пользователя просто на мгновение чуть дольше
крутится уже показанный `uploading`-стейт до появления прогресс-бара.
Явных доп. UI-состояний под это не нужно, если round-trip укладывается в
обычные сотни миллисекунд — стоит подтвердить визуально в Playwright MCP
(п. 5 плана), не выглядит ли это как «зависание» на медленном
соединении.

### 4.4 Что меняется в `page.tsx`/`file-upload-form.tsx`/`meeting-file-upload.ts`

- `page.tsx:100` — `<FileUploadForm accessToken={accessToken} .../>` →
  `<FileUploadForm meetingId={meetingId} />` без токена вообще. Сам
  `accessToken`, читаемый в начале компонента (`page.tsx:27`), продолжает
  использоваться для `getMeeting`/`getMeetingFiles` — убирается только
  его передача в клиентский компонент.
- `file-upload-form.tsx` — проп `accessToken` убрать из
  `FileUploadFormProps` вместе с комментарием, объясняющим его
  осознанную передачу (строки 25-32) — этот комментарий станет
  недостоверным и должен быть удалён/переписан под новую схему.
- `meeting-file-upload.ts:97-104,129` — переименовать параметр
  `accessToken` в `uploadToken` в `UploadMeetingFileOptions` и в теле
  `uploadMeetingFile` (`xhr.setRequestHeader('Authorization', \`Bearer ${uploadToken}\`)`)
  — по существу это тот же заголовок, значение только меняет источник.

## 5. Аудит XSS (Фаза 4)

Прочитаны все перечисленные в плане/PRD файлы:
`file-upload-form.tsx`, `delete-file-button.tsx`, `meeting-file-list.tsx`,
`page.tsx`. Результат: **`dangerouslySetInnerHTML`, `innerHTML`,
`insertAdjacentHTML` не встречаются нигде в этих файлах** (и вообще в
`apps/web/src/app/meetings/`). Все места, где на страницу попадают
`file.originalName`/`file.name`/`meeting.title`, — это JSX-интерполяция
`{...}` (React экранирует такие значения по умолчанию):

- `meeting-file-list.tsx:93-94` — `{file.originalName}` в `<span>`.
- `meeting-file-list.tsx:107` — `` `Скачать файл ${file.originalName}` `` в
  `aria-label` (атрибут, не innerHTML — React сериализует как строку
  атрибута, не как разметку).
- `delete-file-button.tsx:50,69` — `fileName` в `aria-label` и в тексте
  `<p>`.
- `file-upload-form.tsx:89,217` — `file.name` в `toast.success(...)`
  (текстовый параметр HeroUI Toast, не HTML) и в `<Label>{fileName}</Label>`.
- `page.tsx:92` — `{meeting.title}` в `<h1>`.

Вывод: технической уязвимости в перечисленных файлах на сегодня нет —
задача Фазы 4 в основном про **фиксацию** этого фактом теста, а не про
исправление кода. Рекомендация по тесту (плану уже соответствует, здесь —
уточнение механики): компонентный тест (не e2e — не нужен реальный
браузер/API) на `MeetingFileList`/`DeleteFileButton` с
`file.originalName = '<img src=x onerror=alert(1)>.pdf'`, рендер через
`@testing-library/react`, проверка `screen.getByText(...)` находит текст
**как есть** (включая нетронутые `<`/`>`) и `container.querySelector('img')`
возвращает `null` — то есть в DOM нет реального `<img>`-узла, а есть
текстовый узел с этими символами. Такой тест ловит регрессию, если в
будущем кто-то добавит `dangerouslySetInnerHTML`, но сам по себе не
находит уязвимостей, которых нет сегодня — по PRD этого достаточно
(«тест... подтверждающий, что значение рендерится как текст»).

В `apps/web` пока не заведены unit/component-тесты (нет `jest`/`vitest` в
`apps/web/package.json` на момент ресерча) — стоит проверить при
реализации, не потребуется ли сначала завести тестовый раннер для
`apps/web`, либо реализовать эту проверку как e2e через Playwright MCP
(рендер встречи/файла с таким именем и `browser_snapshot`/`browser_evaluate`
проверка `document.querySelector`) — тогда тест становится ручным
шагом проверки, а не автоматическим CI-тестом; тут план явно допускает
оба варианта («unit или e2e»).

## 6. Тестирование (соответствие критериям плана)

**Фаза 1** (`UploadTokenService`):

- unit: `issue()` возвращает токен с `sub`/`meetingId`/`scope` (декодировать
  через `jwt.decode`, как это уже делает `test/utils/jwt.ts` для access-токена),
  `exp - iat` короче, чем у access-токена (сравнить с `JWT_EXPIRES_IN`).
- e2e на `POST /meetings/:meetingId/upload-token`: не-участник → 403 (та же
  `MeetingParticipantGuard`, что и на других роутах — поведение уже
  протестировано для них, здесь просто новый роут с тем же guard'ом);
  участник → 201 + `{ uploadToken, expiresAt }`, декодированный токен
  содержит верные claims.

**Фаза 2** (`UploadTokenGuard` + правка `JwtAuthGuard`):

- e2e-матрица на `POST/GET/DELETE meetings/:meetingId/files*` и
  `GET /meetings/:meetingId`: обычный access-токен на `POST .../files` →
  401 (сценарий из п. 2.3, ранее не тестировался явно — стоит добавить, раз
  теперь это осмысленное поведение); upload-токен своей встречи на
  `POST .../files` → 201; upload-токен встречи A на `POST` для встречи B →
  403; upload-токен на `GET .../files`, `GET .../files/:fileId`,
  `DELETE .../files/:fileId`, `GET /meetings/:meetingId` → 401 (ловится
  правкой `JwtAuthGuard`); истёкший upload-токен (подписать с
  `expiresIn: '-1s'` в тесте, как уже может понадобиться для access-токена)
  → 401.

## 7. Что обновить в документации (Фаза 5) — конкретика

`apps/api/CLAUDE.md`:

- Раздел «Файлы встречи (CQRS)», контракт `POST /meetings/:meetingId/files`
  — заменить «требует `JwtAuthGuard` + `MeetingParticipantGuard`» на
  «требует `UploadTokenGuard`» и описать источник токена.
- Раздел «Встречи и участники (CQRS)» — добавить `POST
/meetings/:meetingId/upload-token` в контракт HTTP и в структуру
  каталога `meetings/queries/`.
- Раздел «Авторизация и пользователи (CQRS)» — упомянуть
  `UploadTokenService`/`UploadTokenGuard` рядом с `AccessTokenService`/
  `JwtAuthGuard`, и новую переменную `UPLOAD_TOKEN_EXPIRES_IN` там, где
  описан `JWT_EXPIRES_IN`.

`apps/web/CLAUDE.md`:

- Раздел «Работа с API», абзац про исключение из правила «бэкенд
  вызывается только с сервера» (строка 88) — переформулировать: теперь в
  клиентский код не передаётся `accessToken`, а `FileUploadForm`
  запрашивает upload-токен через server action прямо перед загрузкой;
  исключение из правила «только с сервера» по-прежнему касается именно
  финального `XMLHttpRequest`, не изменилось.
- Структура каталога (строка ~34) — добавить упоминание
  `getUploadTokenAction` в описание `actions.ts`.
