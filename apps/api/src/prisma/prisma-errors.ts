const UNIQUE_CONSTRAINT_VIOLATION = 'P2002';

/**
 * true, если ошибка Prisma — нарушение уникального индекса/ограничения
 * (код P2002 в PrismaClientKnownRequestError). Используется в репозиториях
 * для гонок «проверили — вставили»: последнее слово за уникальным индексом
 * в базе, а не за предварительной проверкой в коде.
 */
export function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === UNIQUE_CONSTRAINT_VIOLATION
  );
}
