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
  return inner(event, context);
}
