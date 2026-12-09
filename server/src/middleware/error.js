import { AppError } from '../errors.js';

// 404 для неизвестных маршрутов — в формате контракта.
export function notFoundHandler(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Маршрут не найден' } });
}

// Единый обработчик ошибок: AppError, ошибки парсинга JSON, известные ошибки Prisma.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof AppError) {
    const payload = { code: error.code, message: error.message };
    if (error.fields) payload.fields = error.fields;
    return res.status(error.status).json({ error: payload });
  }

  // express.json(): тело больше лимита (например, картинка > 5 МБ).
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({
      error: { code: 'VALIDATION', message: 'Файл слишком большой — максимум 5 МБ' },
    });
  }

  // express.json() при битом теле запроса.
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: { code: 'VALIDATION', message: 'Некорректный JSON в теле запроса' },
    });
  }

  // Prisma: нарушение уникальности.
  if (error?.code === 'P2002') {
    return res.status(409).json({
      error: { code: 'CONFLICT', message: 'Запись с такими данными уже существует' },
    });
  }

  // Prisma: запись не найдена.
  if (error?.code === 'P2025') {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Запись не найдена' } });
  }

  // Prisma: некорректное значение поля (например, невалидный uuid).
  if (error?.code === 'P2023' || error?.code === 'P2000') {
    return res.status(400).json({
      error: { code: 'VALIDATION', message: 'Некорректные данные в запросе' },
    });
  }

  if (error?.name === 'PrismaClientValidationError') {
    return res.status(400).json({
      error: { code: 'VALIDATION', message: 'Некорректные данные в запросе' },
    });
  }

  console.error('[notes-api] необработанная ошибка:', error);
  return res.status(500).json({
    error: { code: 'INTERNAL', message: 'Внутренняя ошибка сервера' },
  });
}
