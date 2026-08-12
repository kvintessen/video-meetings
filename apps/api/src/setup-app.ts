import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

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

  const config = app.get(ConfigService);
  // CORS_ORIGIN — адрес web в браузере пользователя (localhost с хостовым
  // портом), а не docker-имя сервиса `web`: заголовок Origin присылает браузер.
  // credentials — задел на браузерные запросы с cookie/Authorization.
  app.enableCors({
    origin: config.get<string>('CORS_ORIGIN', 'http://localhost:3000'),
    credentials: true,
  });

  return app;
}
