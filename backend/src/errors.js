// Доменные ошибки API. Контракт notes-app/API.md задаёт коды и HTTP-статусы:
// VALIDATION / UNAUTHORIZED / NOT_FOUND / CONFLICT / INTERNAL.

const STATUS_BY_CODE = {
  VALIDATION: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL: 500,
};

export class AppError extends Error {
  constructor(code, message, fields) {
    super(message);
    this.name = 'AppError';
    this.code = STATUS_BY_CODE[code] ? code : 'INTERNAL';
    this.status = STATUS_BY_CODE[this.code];
    if (fields) this.fields = fields;
  }
}

export const validationError = (message, fields) => new AppError('VALIDATION', message, fields);
export const unauthorized = (message = 'Требуется авторизация') => new AppError('UNAUTHORIZED', message);
export const notFound = (message = 'Запись не найдена') => new AppError('NOT_FOUND', message);
export const conflict = (message, fields) => new AppError('CONFLICT', message, fields);
