import { defineConfig } from 'prisma/config';
import { loadApiEnv } from './src/load-env';

// Prisma не читает .env сам: при NODE_ENV=test берём .env.test, иначе .env.
loadApiEnv();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env['DATABASE_URL'],
  },
});
