// Заложенный набор данных. Копируется в localStorage при первом открытии
// и после кнопки «Сбросить демо-данные».
import seed from './seed.json';

export const DEMO_ACCOUNT = Object.freeze({ ...seed.demoAccount });

export function createSeedDatabase() {
  // JSON-копия, чтобы вызовы не меняли исходный объект из модуля.
  return JSON.parse(JSON.stringify(seed.database));
}

export default seed;
