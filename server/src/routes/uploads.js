import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { validationError } from '../errors.js';

// Загрузка изображений для редактора заметок.
// Файл приходит как data URL (клиент читает File через FileReader), поэтому
// multipart-парсер не нужен. Принимаем только растровые форматы с проверкой
// магических байтов — SVG не пускаем (внутри может быть скрипт).

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_BASE64 = Math.ceil((MAX_BYTES * 4) / 3) + 1024;

const ALLOWED = {
  png: { mime: 'image/png', ext: 'png' },
  jpeg: { mime: 'image/jpeg', ext: 'jpg' },
  webp: { mime: 'image/webp', ext: 'webp' },
  gif: { mime: 'image/gif', ext: 'gif' },
};

function detectType(buffer) {
  if (buffer.length < 12) return null;
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpeg';
  if (buffer.subarray(0, 4).toString('latin1') === 'RIFF'
    && buffer.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  if (buffer.subarray(0, 6).toString('latin1') === 'GIF87a'
    || buffer.subarray(0, 6).toString('latin1') === 'GIF89a') return 'gif';
  return null;
}

// data:image/png;base64,....  или чистый base64 отдельным полем.
function parsePayload(body) {
  if (typeof body?.dataUrl === 'string') {
    const match = body.dataUrl.match(/^data:([\w/+-]+);base64,([\s\S]+)$/);
    if (!match) throw validationError('Ожидается data URL изображения', { dataUrl: 'Некорректный формат' });
    return { declaredMime: match[1], base64: match[2] };
  }
  if (typeof body?.base64 === 'string') {
    return { declaredMime: body.mimeType ?? '', base64: body.base64 };
  }
  throw validationError('Не передан файл изображения', { dataUrl: 'Обязательное поле' });
}

function publicBase(req) {
  const forwardedProto = req.get('x-forwarded-proto');
  const proto = (forwardedProto ? forwardedProto.split(',')[0].trim() : req.protocol) || 'http';
  const host = req.get('x-forwarded-host') || req.get('host') || `localhost:${config.port}`;
  return `${proto}://${host}`;
}

const router = Router();

router.post('/', async (req, res, next) => {
  try {
    const { base64 } = parsePayload(req.body ?? {});
    if (base64.length > MAX_BASE64) {
      throw validationError('Файл больше 5 МБ', { file: 'Максимальный размер — 5 МБ' });
    }

    let buffer;
    try {
      buffer = Buffer.from(base64, 'base64');
    } catch {
      throw validationError('Не удалось прочитать файл', { file: 'Некорректные данные' });
    }

    if (!buffer.length) throw validationError('Пустой файл', { file: 'Файл пустой' });
    if (buffer.length > MAX_BYTES) {
      throw validationError('Файл больше 5 МБ', { file: 'Максимальный размер — 5 МБ' });
    }

    const type = detectType(buffer);
    if (!type) {
      throw validationError('Поддерживаются PNG, JPEG, WEBP и GIF', { file: 'Неподдерживаемый формат' });
    }

    const { ext } = ALLOWED[type];
    const name = `${randomUUID()}.${ext}`;
    await mkdir(config.uploadDir, { recursive: true });
    await writeFile(path.join(config.uploadDir, name), buffer);

    res.status(201).json({
      url: `${publicBase(req)}/uploads/${name}`,
      size: buffer.length,
      mimeType: ALLOWED[type].mime,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
