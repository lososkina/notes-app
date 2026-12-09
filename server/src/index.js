import { config } from './config.js';
import { createApp } from './app.js';
import { prisma } from './prisma.js';

const app = createApp();

try {
  await prisma.$connect();
} catch (error) {
  console.error('[notes-api] не удалось подключиться к БД:', error.message);
  console.error('[notes-api] проверьте DATABASE_URL в server/.env и что поднята notes-db (docker compose up -d db)');
  process.exit(1);
}

const server = app.listen(config.port, () => {
  console.log(`[notes-api] слушает http://localhost:${config.port}/api (${config.nodeEnv})`);
});

function shutdown(signal) {
  console.log(`[notes-api] ${signal}: останавливаюсь`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
