# CLAUDE.md — apps/api/src/users

Пользователи. У модуля нет собственных HTTP-маршрутов — весь доступ снаружи идёт через шину CQRS. Общее — `apps/api/CLAUDE.md`.

## Данные

- `USERS_REPOSITORY` (`PrismaUsersRepository`) — единственная точка доступа к Prisma для пользователей.
- Официальная точка входа для других модулей — `FindUserByEmailQuery`; `auth` и `meetings` ходят через неё по шине CQRS, а не через `imports: [UsersModule]` (см. `apps/api/CLAUDE.md`, раздел CQRS).
- Гонку между проверкой занятости e-mail и вставкой закрывает уникальный индекс в БД: `PrismaUsersRepository.create` ловит нарушение и превращает его в `409` (см. комментарий в `prisma-users.repository.ts`).
