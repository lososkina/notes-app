import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import authRouter from './routes/auth.js';
import categoriesRouter from './routes/categories.js';
import notesRouter from './routes/notes.js';
import tagsRouter from './routes/tags.js';
import uploadsRouter from './routes/uploads.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');

  // Netlify Functions: serverless-http отдаёт тело буфером, а express.json
  // читает поток. Разбираем буфер сами и помечаем запрос прочитанным.
  app.use((req, _res, next) => {
    if (Buffer.isBuffer(req.body)) {
      try {
        req.body = JSON.parse(req.body.toString('utf8'));
      } catch {
        req.body = {};
      }
      req._body = true;
    }
    next();
  });
  // за прокси (nginx/Caddy) нужен реальный протокол и хост для абсолютных ссылок на файлы
  app.set('trust proxy', true);

  const corsOrigin = process.env.CORS_ORIGIN;
  app.use(
    cors(
      corsOrigin
        ? { origin: corsOrigin.split(',').map((o) => o.trim()).filter(Boolean) }
        : {},
    ),
  );
  // у загрузки картинок свой лимит: файл приходит как base64 в JSON
  app.use('/api/uploads', express.json({ limit: '8mb' }));
  app.use(express.json({ limit: '256kb' }));

  // картинки из заметок отдаём статикой (в docker каталог смонтирован томом)
  app.use(
    '/uploads',
    express.static(config.uploadDir, {
      maxAge: '30d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    }),
  );

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/categories', requireAuth, categoriesRouter);
  app.use('/api/notes', requireAuth, notesRouter);
  app.use('/api/tags', requireAuth, tagsRouter);
  app.use('/api/uploads', requireAuth, uploadsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
