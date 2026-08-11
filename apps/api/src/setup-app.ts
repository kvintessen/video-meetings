import { INestApplication, ValidationPipe } from '@nestjs/common';

/**
 * Глобальная настройка приложения. Вынесена отдельно, чтобы main.ts и e2e-тесты
 * поднимали приложение одинаково.
 */
export function setupApp<T extends INestApplication>(app: T): T {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  return app;
}
