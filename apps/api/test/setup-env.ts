import { loadApiEnv } from '../src/load-env';

// setupFiles выполняется до импорта тестов, а значит до AppModule: и
// ConfigModule, и PrismaService увидят уже подменённое окружение.
// NODE_ENV выставляем явно — jest делает это, только если переменная пустая,
// а контейнер api получает NODE_ENV=development из docker-compose.
process.env.NODE_ENV = 'test';

loadApiEnv();
