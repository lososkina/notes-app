import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { prisma } from '../prisma.js';
import { unauthorized } from '../errors.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Проверка заголовка Authorization: Bearer <token>; req.user — запись User.
export async function requireAuth(req, res, next) {
  try {
    const header = req.get('authorization') ?? '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) throw unauthorized('Требуется авторизация');

    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch {
      throw unauthorized('Недействительный или истёкший токен');
    }

    const userId = typeof payload === 'object' && payload !== null ? payload.sub : undefined;
    if (typeof userId !== 'string' || !UUID_RE.test(userId)) {
      throw unauthorized('Недействительный или истёкший токен');
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw unauthorized('Пользователь не найден');

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}
