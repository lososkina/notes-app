// Ошибки имитации REST API: тот же формат, что был у настоящего бэкенда.
export class ApiError extends Error {
  constructor(status, { code, message, fields } = {}) {
    super(message || 'Не удалось выполнить запрос');
    this.name = 'ApiError';
    this.status = status;
    this.code = code || null;
    this.fields = fields || null;
  }
}

export const validationError = (message, fields) =>
  new ApiError(400, { code: 'VALIDATION', message, fields });

export const unauthorized = (message = 'Требуется авторизация') =>
  new ApiError(401, { code: 'UNAUTHORIZED', message });

export const notFound = (message = 'Запись не найдена') =>
  new ApiError(404, { code: 'NOT_FOUND', message });

export const conflict = (message, fields) =>
  new ApiError(409, { code: 'CONFLICT', message, fields });

export const storageFull = () =>
  new ApiError(400, {
    code: 'STORAGE_FULL',
    message: 'Хранилище браузера заполнено. Удалите заметки с изображениями или сбросьте демо-данные.',
  });
