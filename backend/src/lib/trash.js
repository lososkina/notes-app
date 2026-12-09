import { prisma } from '../prisma.js';

// Корзина обещает хранить заметки 30 дней. Раз в шесть часов удаляем то,
// что пролежало дольше: иначе обещание на экране расходится с поведением.
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const INTERVAL_MS = 6 * 60 * 60 * 1000;

export async function purgeExpiredTrash() {
  const cutoff = new Date(Date.now() - RETENTION_MS);
  const result = await prisma.note.deleteMany({
    where: { deletedAt: { lt: cutoff } },
  });
  if (result.count > 0) {
    console.log(`[trash] удалено заметок старше 30 дней: ${result.count}`);
  }
  return result.count;
}

export function startTrashCleanup() {
  purgeExpiredTrash().catch((error) => {
    console.warn('[trash] не удалось очистить корзину:', error.message);
  });
  const timer = setInterval(() => {
    purgeExpiredTrash().catch((error) => {
      console.warn('[trash] не удалось очистить корзину:', error.message);
    });
  }, INTERVAL_MS);
  timer.unref();
  return timer;
}
