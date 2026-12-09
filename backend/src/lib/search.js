import { prisma } from '../prisma.js';

// Полнотекстовый поиск по-русски средствами PostgreSQL.
// ILIKE не умел склонения: «психология» не находила «психологии»,
// а во время набора «психо» не находилось ничего. to_tsvector('russian')
// приводит слова к леммам, to_tsquery с :* ищет по префиксу.
const SEARCH_EXPRESSION = `to_tsvector('russian', coalesce(title, '') || ' ' || regexp_replace(coalesce(body, ''), '<[^>]+>', ' ', 'g'))`;

function buildTsQuery(input) {
  // Оставляем буквы и цифры: пользователь не должен уметь ломать синтаксис tsquery.
  const terms = String(input)
    .toLowerCase()
    .replace(/ё/g, 'е')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, 8);
  if (!terms.length) return '';
  return terms.map((term) => `${term}:*`).join(' & ');
}

export async function ensureSearchIndex() {
  try {
    await prisma.$executeRawUnsafe(
      `CREATE INDEX IF NOT EXISTS "Note_search_idx" ON "Note" USING GIN (${SEARCH_EXPRESSION})`,
    );
  } catch (error) {
    // Индекс — ускорение, а не условие работы поиска; не валим старт API.
    console.warn('[search] не удалось создать индекс поиска:', error.message);
  }
}

export async function findNoteIdsByQuery(userId, query, { trash = false } = {}) {
  const tsQuery = buildTsQuery(query);
  if (!tsQuery) return [];

  // $1–$3 — данные пользователя; выражение поиска — константа модуля.
  const rows = await prisma.$queryRawUnsafe(
    `SELECT id FROM "Note"
     WHERE "userId" = $1::uuid
       AND (($3::boolean = false AND "deletedAt" IS NULL)
         OR ($3::boolean = true AND "deletedAt" IS NOT NULL))
       AND ${SEARCH_EXPRESSION} @@ to_tsquery('russian', $2)`,
    userId,
    tsQuery,
    trash,
  );
  return rows.map((row) => row.id);
}
