import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Корень каталога server/ (файл лежит в server/src/config.js).
// В бандле Netlify import.meta.url вырезается — тогда считаем от cwd.
let moduleDir = process.cwd();
try {
  moduleDir = path.dirname(fileURLToPath(import.meta.url));
} catch {
  moduleDir = process.cwd();
}
const serverRoot = path.resolve(moduleDir, '..');
const envPath = path.join(serverRoot, '.env');

// Node 24 умеет читать .env без dotenv. Уже заданные переменные окружения
// (например, из docker compose) имеют приоритет над значениями из файла.
if (existsSync(envPath)) {
  try {
    process.loadEnvFile(envPath);
  } catch (error) {
    console.warn(`[config] не удалось прочитать ${envPath}: ${error.message}`);
  }
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  // HTTPS включается, если заданы оба пути: TLS терминирует сам Node,
  // отдельный веб-сервер на сервере не нужен (как у FinTrack)
  tlsCert: process.env.TLS_CERT ?? '',
  tlsKey: process.env.TLS_KEY ?? '',
  // каталог для картинок из редактора; в docker это том notes-uploads
  uploadDir: process.env.UPLOAD_DIR ?? path.join(serverRoot, 'uploads'),
  jwtSecret: process.env.JWT_SECRET ?? 'notes-dev-jwt-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  nodeEnv: process.env.NODE_ENV ?? 'development',
};
