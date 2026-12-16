// Заложенный набор данных. Копируется в localStorage при первом открытии.
import seed from './seed.json';

export const DEMO_ACCOUNTS = Object.freeze([
  Object.freeze({ role: 'Основной', ...seed.demoAccount }),
  Object.freeze({ role: 'Пустой', ...seed.emptyAccount }),
]);

export function createSeedDatabase() {
  // JSON-копия, чтобы вызовы не меняли исходный объект из модуля.
  return JSON.parse(JSON.stringify(seed.database));
}

export default seed;
