import { config as loadEnv } from 'dotenv';

/**
 * Единая точка загрузки окружения для Prisma CLI и e2e-тестов.
 *
 * docker-compose отдаёт контейнеру api DATABASE_URL/JWT_* от базы разработки,
 * а dotenv и ConfigModule по умолчанию не трогают уже заданные переменные.
 * Поэтому в тестовом режиме .env.test грузится с override — без него e2e
 * уходили в базу разработки и чистили её (в beforeEach идёт deleteMany).
 */
export function loadApiEnv(
  nodeEnv: string = process.env.NODE_ENV ?? 'development',
): void {
  if (nodeEnv === 'test') {
    // Только .env.test и только он: со списком путей dotenv в режиме override
    // отдаёт приоритет последнему файлу, то есть обычному .env.
    loadEnv({ path: '.env.test', override: true, quiet: true });
    assertTestDatabase();
    return;
  }

  loadEnv({ path: [`.env.${nodeEnv}`, '.env'], quiet: true });
}

/** Страховка от прогона e2e по чужой базе: тесты удаляют данные. */
function assertTestDatabase(): void {
  const url = process.env['DATABASE_URL'];

  if (!url) {
    throw new Error(
      'NODE_ENV=test, но DATABASE_URL не задан — проверь apps/api/.env.test',
    );
  }

  const database = new URL(url).pathname.replace(/^\//, '');

  if (!database.endsWith('_test')) {
    throw new Error(
      `NODE_ENV=test, но DATABASE_URL указывает на базу "${database}" вместо тестовой (*_test). ` +
        'Прогон остановлен: e2e очищают таблицы.',
    );
  }
}
