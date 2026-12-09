import { z } from 'zod';
import { validationError } from '../errors.js';

// Провалидировать входные данные zod-схемой и превратить ZodError в формат
// контракта: { error: { code: 'VALIDATION', message, fields } }.
export function validate(schema, data) {
  const result = schema.safeParse(data);
  if (result.success) return result.data;

  const fields = {};
  for (const issue of result.error.issues) {
    const key = issue.path.length ? issue.path.join('.') : '_';
    if (!fields[key]) fields[key] = issue.message;
  }
  throw validationError(result.error.issues[0]?.message ?? 'Некорректные данные', fields);
}

const idSchema = z.string().uuid('Некорректный идентификатор');

// Идентификаторы (uuid) в параметрах пути: /notes/:id и т. п.
export function validateId(value) {
  return validate(idSchema, value);
}
