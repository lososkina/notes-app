import serverless from 'serverless-http';
import { createApp } from '../../src/app.js';

const inner = serverless(createApp());
const PREFIX = '/.netlify/functions/api';

// Редирект приводит /api/* к /.netlify/functions/api/*,
// а Express ждёт /api/*: возвращаем префикс на место.
export async function handler(event, context) {
  if (typeof event.path === 'string' && event.path.startsWith(PREFIX)) {
    event.path = '/api' + (event.path.slice(PREFIX.length) || '/');
  }

  // Netlify может отдать тело уже разобранным объектом или в base64 —
  // serverless-http ждёт строку.
  if (event.body && typeof event.body === 'object') {
    event.body = JSON.stringify(event.body);
    event.isBase64Encoded = false;
  } else if (typeof event.body === 'string' && event.isBase64Encoded) {
    event.body = Buffer.from(event.body, 'base64').toString('utf8');
    event.isBase64Encoded = false;
  }

  return inner(event, context);
}
