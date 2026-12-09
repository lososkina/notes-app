import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { config } from './config.js';
import { createApp } from './app.js';
import { prisma } from './prisma.js';
import { ensureSearchIndex } from './lib/search.js';
import { startTrashCleanup } from './lib/trash.js';

const app = createApp();

try {
  await prisma.$connect();
} catch (error) {
  console.error('[notes-api] не удалось подключиться к БД:', error.message);
  console.error('[notes-api] проверьте DATABASE_URL в server/.env и что поднята notes-db (docker compose up -d db)');
  process.exit(1);
}

// Индекс поиска и фоновая чистка корзины: обе задачи не должны мешать старту.
await ensureSearchIndex();
startTrashCleanup();

// HTTPS, если смонтированы сертификаты Let's Encrypt (TLS_CERT и TLS_KEY),
// иначе обычный HTTP — так работает локальная разработка.
let server;
let protocol = 'http';
if (config.tlsCert && config.tlsKey && existsSync(config.tlsCert) && existsSync(config.tlsKey)) {
  server = https.createServer(
    { cert: readFileSync(config.tlsCert), key: readFileSync(config.tlsKey) },
    app,
  );
  protocol = 'https';
} else {
  server = http.createServer(app);
}
server.listen(config.port, () => {
  console.log(`[notes-api] слушает ${protocol}://localhost:${config.port}/api (${config.nodeEnv})`);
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
