# CLAUDE.md — apps/api/src/auth

Регистрация, логин, access-токен и scoped upload-токен для загрузки файлов. Общее — `apps/api/CLAUDE.md`.

## Access-токен

- `JwtAuthGuard` (`guards/jwt-auth.guard.ts`) — единственная точка проверки токена; глобального guard'а нет, новый защищённый контроллер вешает `@UseGuards(JwtAuthGuard)` сам, `@CurrentUser()` работает только после него.
- Токен — JWT HS256, payload `{ sub, email }`. E-mail нормализуется в DTO (trim + lowercase), пароль хранится как bcrypt-хэш. `POST /auth/login` отвечает одинаковым `401` и на неверный пароль, и на неизвестный e-mail — не расщепляй эти случаи (см. `commands/login-user.handler.ts`).
- Чтобы `JwtAuthGuard` заработал в чужом модуле, тот должен импортировать `AuthModule` **и отдельно** перечислить `JwtAuthGuard` в своих `providers` — паттерн и причина в `meetings/CLAUDE.md` (`meetings.module.ts`), повторяй его в новых модулях.

## Upload-токен

- `upload-token.service.ts` выдаёт отдельный короткоживущий scoped-токен для прямой загрузки файла из браузера. Выдаёт его `POST /meetings/:meetingId/upload-token` — эндпоинт на `MeetingsController`, за `JwtAuthGuard` + `MeetingParticipantGuard` (см. `meetings/CLAUDE.md`) — текущему участнику встречи.
- Принимает этот токен только `POST /meetings/:meetingId/files`, за `UploadTokenGuard` (`guards/upload-token.guard.ts`): проверяет подпись/`exp`, claim `scope === 'file-upload'` и совпадение claim `meetingId` с `:meetingId` маршрута — в базу не ходит (см. `apps/api/src/files/CLAUDE.md`).
- `JwtAuthGuard`, в свою очередь, явно отклоняет upload-токен (по claim `scope`) на всех прочих маршрутах — оба подписаны одним секретом, и без этой проверки `JwtAuthGuard` принял бы upload-токен как обычный access-токен.
- Контекст решения — `docs/*-scoped-file-upload-token.md`.
