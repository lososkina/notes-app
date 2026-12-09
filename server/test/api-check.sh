#!/usr/bin/env bash
# Сквозная проверка контракта notes-app/API.md реальными curl-запросами.
#
# Запуск (из каталога server/):
#   npm run test:api
#   bash test/api-check.sh
#
# Требует запущенный API (по умолчанию http://localhost:4000/api) и поднятую
# notes-db (cd notes-app && docker compose up -d db). Скрипт проверяет базовые
# демо-данные и при расхождении пересоздаёт их через prisma/seed.js.
# Разрушительные проверки (очистка корзины) выполняются на временном
# пользователе, демо-аккаунт и его корзина в итоге не меняются.

set -uo pipefail
export LC_ALL=C

API=${API:-http://localhost:4000/api}
DEMO_EMAIL=${DEMO_EMAIL:-o.osokina@stud.edu.ru}
DEMO_PASSWORD=${DEMO_PASSWORD:-notes12345}

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
SERVER_DIR=$(dirname "$SCRIPT_DIR")
TMP=$(mktemp -d "${TMPDIR:-/tmp}/notes-api-check.XXXXXX")
BODY="$TMP/body.json"
HEADERS="$TMP/headers.txt"
trap 'rm -rf "$TMP"' EXIT

PASS=0
FAIL=0
CHECKS=0
STATUS=""
LAST=""
TOKEN=""
TEMP_TOKEN=""
TEMP_EMAIL="api-check-temp@example.com"
NOTE_ID=""
LONG_PREVIEW_ID=""
TRASH_NOTE_ID=""
CATEGORY_ID=""
CATEGORY_NOTE_ID=""
KONSPEKT_ID=""
UCHEDA_ID=""

C_GREEN=$'\033[32m'
C_RED=$'\033[31m'
C_DIM=$'\033[2m'
C_BOLD=$'\033[1m'
C_OFF=$'\033[0m'
if [ ! -t 1 ]; then C_GREEN=""; C_RED=""; C_DIM=""; C_BOLD=""; C_OFF=""; fi

pass() {
  CHECKS=$((CHECKS + 1))
  PASS=$((PASS + 1))
  printf '  %s✓%s %s\n' "$C_GREEN" "$C_OFF" "$1"
}

fail() {
  CHECKS=$((CHECKS + 1))
  FAIL=$((FAIL + 1))
  printf '  %s✗ %s%s\n' "$C_RED" "$1" "$C_OFF"
  if [ -s "$BODY" ]; then
    printf '    тело ответа: %s\n' "$(head -c 400 "$BODY" | tr '\n' ' ')"
  fi
}

section() {
  printf '\n%s── %s ──%s\n' "$C_BOLD" "$1" "$C_OFF"
}

show() {
  local preview
  preview=$(head -c 160 "$BODY" 2>/dev/null | tr '\n' ' ')
  printf '  %s*%s %-46s → HTTP %s\n' "$C_DIM" "$C_OFF" "$LAST" "$STATUS"
  if [ -n "$preview" ]; then
    printf '    %s\n' "$preview"
  fi
}

# request <METHOD> <PATH> [BODY] [TOKEN]
request() {
  local method=$1
  local path=$2
  local data=${3:-}
  local token=${4:-}
  local args=(-sS --max-time 20 -o "$BODY" -D "$HEADERS" -w '%{http_code}' -X "$method" "$API$path")

  if [ -n "$data" ]; then
    args+=(-H 'Content-Type: application/json' --data-binary "$data")
  fi
  if [ -n "$token" ]; then
    args+=(-H "Authorization: Bearer $token")
  fi

  STATUS=$(curl "${args[@]}" 2>"$TMP/curl.err") || STATUS="000"
  LAST="$method $path"
  show
}

json_field() {
  # $1 — JS-выражение от распарсенного ответа d
  node -e '
    const fs = require("node:fs");
    const [file, expression] = process.argv.slice(1);
    let data;
    try { data = JSON.parse(fs.readFileSync(file, "utf8")); } catch { process.exit(1); }
    let value;
    try { value = Function("d", "return (" + expression + ");")(data); } catch { process.exit(1); }
    if (value === undefined || value === null) process.exit(1);
    process.stdout.write(String(value));
  ' "$BODY" "$1"
}

json_ok() {
  # $1 — JS-выражение от d, должно быть истинным
  node -e '
    const fs = require("node:fs");
    const [file, expression] = process.argv.slice(1);
    let data;
    try { data = JSON.parse(fs.readFileSync(file, "utf8")); } catch { process.exit(1); }
    try { process.exit(Function("d", "return (" + expression + ");")(data) ? 0 : 1); } catch { process.exit(1); }
  ' "$BODY" "$1"
}

urlencode() {
  node -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$1"
}

assert_status() {
  local expected=$1
  local description=${2:-$LAST}
  if [ "$STATUS" = "$expected" ]; then
    pass "$description → HTTP $STATUS"
  else
    fail "$description: ожидали HTTP $expected, получили HTTP $STATUS"
  fi
}

assert_json() {
  local description=$1
  local expression=$2
  if json_ok "$expression"; then
    pass "$description"
  else
    fail "$description: условие не выполнено [$expression]"
  fi
}

assert_body_empty() {
  if [ ! -s "$BODY" ]; then
    pass "$1: тело ответа пустое"
  else
    fail "$1: ожидали пустое тело, получили $(head -c 160 "$BODY")"
  fi
}

assert_header() {
  local description=$1
  local pattern=$2
  if grep -qi "$pattern" "$HEADERS"; then
    pass "$description"
  else
    fail "$description: заголовок /$pattern/ не найден"
  fi
}

assert_seed_titles() {
  if node -e '
    const fs = require("node:fs");
    const active = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    const trash = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
    const required = [
      "Конспект по психологии", "Список литературы к курсовой", "Идеи для проекта",
      "Расписание сессии", "Рецепт сырников", "План на неделю", "Цитаты из книги",
      "Пароли от Wi-Fi", "Список продуктов", "Подарки на НГ", "Темы для эссе",
      "Старый список покупок", "Черновик эссе", "Заметка без названия",
      "Шпаргалка по CSS", "Фильмы на выходные",
    ];
    const all = [...active.items, ...trash.items].map((note) => note.title);
    const missing = required.filter((title) => !all.includes(title));
    if (missing.length > 0) {
      console.error("нет заметок: " + missing.join(", "));
      process.exit(1);
    }
    if (new Set(all).size !== 16 || all.length !== 16) {
      console.error("ожидали 16 уникальных заметок, получили " + all.length + " строк / " + new Set(all).size + " уникальных");
      process.exit(1);
    }
  ' "$TMP/active.json" "$TMP/trash.json" 2>"$TMP/titles.err"; then
    pass '16 демо-заметок из макета на месте (13 активных + 3 в корзине, без дублей)'
  else
    fail "набор демо-заметок не совпал: $(cat "$TMP/titles.err")"
  fi
}

hard_delete_all_notes() {
  # $1 — токен; удаляет все заметки пользователя навсегда (активные и из корзины).
  local token=$1 path ids id
  for path in "/notes" "/notes?trash=1"; do
    request GET "$path" "" "$token" >/dev/null 2>&1
    ids=$(json_field 'd.items.map((n) => n.id).join(" ")' 2>/dev/null) || ids=""
    for id in $ids; do
      request DELETE "/notes/$id/hard" "" "$token" >/dev/null 2>&1
    done
  done
}

cleanup_demo_test_data() {
  # Убираем хвосты прошлых прогонов, чтобы повторный запуск был идемпотентным.
  local path ids id
  for path in "/notes?q=$(urlencode 'API-проверка')" "/notes?trash=1&q=$(urlencode 'API-проверка')"; do
    request GET "$path" "" "$TOKEN" >/dev/null 2>&1
    ids=$(json_field 'd.items.map((n) => n.id).join(" ")' 2>/dev/null) || ids=""
    for id in $ids; do
      request DELETE "/notes/$id/hard" "" "$TOKEN" >/dev/null 2>&1
    done
  done

  request GET /categories "" "$TOKEN" >/dev/null 2>&1
  ids=$(json_field 'd.filter((c) => c.name.startsWith("API-проверка")).map((c) => c.id).join(" ")' 2>/dev/null) || ids=""
  for id in $ids; do
    request DELETE "/categories/$id" "" "$TOKEN" >/dev/null 2>&1
  done
}

ensure_seed() {
  request GET /notes "" "$TOKEN"
  local active
  active=$(json_field 'd.total' 2>/dev/null) || active=""
  request GET '/notes?trash=1' "" "$TOKEN"
  local trashed
  trashed=$(json_field 'd.total' 2>/dev/null) || trashed=""

  if [ "$active" != "13" ] || [ "$trashed" != "3" ]; then
    printf '\n%s! Демо-данные отличаются от сида (активных: %s, в корзине: %s). Пересоздаю: node prisma/seed.js%s\n' \
      "$C_DIM" "${active:-?}" "${trashed:-?}" "$C_OFF"
    ( cd "$SERVER_DIR" && node prisma/seed.js >/dev/null ) || {
      printf '%sНе удалось выполнить seed — проверьте notes-db и server/.env%s\n' "$C_RED" "$C_OFF"
      exit 1
    }
  fi
}

# ─────────────────────────────────────────────────────────────────────────────
printf '%s== Проверка API «Заметки»: %s ==%s\n' "$C_BOLD" "$API" "$C_OFF"

if ! curl -sS --max-time 3 -o /dev/null "$API/health"; then
  printf '%sAPI недоступен по адресу %s.%s\n' "$C_RED" "$API" "$C_OFF"
  printf 'Запустите: cd notes-app/server && node src/index.js (и notes-db: cd notes-app && docker compose up -d db)\n'
  exit 1
fi

# ── 0. Health ────────────────────────────────────────────────────────────────
section "0. Служебное"
request GET /health
assert_status 200 'GET /api/health доступен'
assert_json 'health отдаёт status=ok' 'd.status === "ok"'

# ── 1. Auth ──────────────────────────────────────────────────────────────────
section "1. Auth: register / login / me"
request POST /auth/login "{\"email\":\"$DEMO_EMAIL\",\"password\":\"$DEMO_PASSWORD\"}"
assert_status 200 'POST /api/auth/login (демо-аккаунт) → 200'
assert_json 'логин вернул {user:{id,email,name}, token}' \
  'typeof d.token === "string" && d.token.length > 20 && d.user && d.user.email === "o.osokina@stud.edu.ru" && d.user.name === "Осокина О. С." && typeof d.user.id === "string"'
TOKEN=$(json_field 'd.token') || fail 'не удалось извлечь token из ответа login'

request GET /auth/me "" "$TOKEN"
assert_status 200 'GET /api/auth/me с токеном → 200'
assert_json 'me вернул того же пользователя, без пароля' \
  'd.user.email === "o.osokina@stud.edu.ru" && typeof d.user.id === "string" && d.user.password === undefined'

request GET /auth/me
assert_status 401 'GET /api/auth/me без токена → 401'
assert_json 'код ошибки UNAUTHORIZED' 'd.error.code === "UNAUTHORIZED"'

request GET /auth/me "" "not-a-real-token"
assert_status 401 'GET /api/auth/me с битым токеном → 401'
assert_json 'код ошибки UNAUTHORIZED' 'd.error.code === "UNAUTHORIZED"'

REGISTER_EMAIL="api-check-$(date +%s)@example.com"
request POST /auth/register "{\"email\":\"$REGISTER_EMAIL\",\"password\":\"notes12345\",\"name\":\"Тест Проверков\"}"
assert_status 200 'POST /api/auth/register (новый e-mail) → 200'
assert_json 'register вернул user и token' \
  "typeof d.token === 'string' && d.user.email === '$REGISTER_EMAIL' && d.user.name === 'Тест Проверков'"

request POST /auth/register "{\"email\":\"$REGISTER_EMAIL\",\"password\":\"notes12345\",\"name\":\"Дубль\"}"
assert_status 409 'POST /api/auth/register с занятым e-mail → 409'
assert_json 'код CONFLICT и поле email' 'd.error.code === "CONFLICT" && !!d.error.fields.email'

request POST /auth/register '{"email":"bad-email","password":"notes12345","name":"Тест"}'
assert_status 400 'POST /api/auth/register с невалидным e-mail → 400'
assert_json 'код VALIDATION и поле email' 'd.error.code === "VALIDATION" && !!d.error.fields.email'

request POST /auth/register '{"email":"short-pass@example.com","password":"123","name":"Тест"}'
assert_status 400 'POST /api/auth/register с коротким паролем → 400'
assert_json 'валидация пароля: VALIDATION + fields.password' \
  'd.error.code === "VALIDATION" && d.error.fields.password === "Пароль должен быть не короче 8 символов"'

request POST /auth/login "{\"email\":\"$DEMO_EMAIL\",\"password\":\"wrong-password\"}"
assert_status 401 'POST /api/auth/login с неверным паролем → 401'
assert_json 'код ошибки UNAUTHORIZED' 'd.error.code === "UNAUTHORIZED"'

# Временный пользователь для разрушительных проверок корзины.
request POST /auth/login "{\"email\":\"$TEMP_EMAIL\",\"password\":\"notes12345\"}"
if [ "$STATUS" = "200" ]; then
  TEMP_TOKEN=$(json_field 'd.token') || TEMP_TOKEN=""
else
  request POST /auth/register "{\"email\":\"$TEMP_EMAIL\",\"password\":\"notes12345\",\"name\":\"Временный Проверочный\"}"
  TEMP_TOKEN=$(json_field 'd.token') || TEMP_TOKEN=""
fi
hard_delete_all_notes "$TEMP_TOKEN"

# ── 2. Демо-данные после seed ───────────────────────────────────────────────
section "2. Демо-данные seed (категории, заметки, корзина, закрепление, теги)"
ensure_seed
request GET /notes "" "$TOKEN"
cp "$BODY" "$TMP/active.json"
assert_status 200 'GET /api/notes → 200'
assert_json 'активных заметок 13, total = items.length' \
  'd.total === 13 && d.items.length === 13 && d.items.every((n) => n.deletedAt === null)'
assert_json 'сортировка: закреплённые первыми (Расписание сессии, План на неделю), дальше по updatedAt desc' \
  'd.items[0].pinned === true && d.items[0].title === "Расписание сессии" && d.items[1].pinned === true && d.items[1].title === "План на неделю" && d.items[2].title === "Конспект по психологии"'
assert_json 'у каждой заметки поля контракта, preview ≤ 140 без переносов' \
  'd.items.every((n) => typeof n.id === "string" && typeof n.title === "string" && typeof n.body === "string" && typeof n.preview === "string" && n.preview.length <= 140 && !n.preview.includes("\n") && Array.isArray(n.tags) && typeof n.pinned === "boolean" && typeof n.createdAt === "string" && typeof n.updatedAt === "string")'
KONSPEKT_ID=$(json_field 'd.items.find((n) => n.title === "Конспект по психологии").id') || KONSPEKT_ID=""

request GET '/notes?trash=1' "" "$TOKEN"
cp "$BODY" "$TMP/trash.json"
assert_status 200 'GET /api/notes?trash=1 → 200'
assert_json 'в корзине 3 заметки, у всех deletedAt' \
  'd.total === 3 && d.items.length === 3 && d.items.every((n) => n.deletedAt !== null)'
assert_json 'в корзине Черновик эссе, Старый список покупок, Заметка без названия' \
  '["Черновик эссе","Старый список покупок","Заметка без названия"].every((title) => d.items.some((n) => n.title === title))'
assert_seed_titles

request GET '/notes?pinned=1' "" "$TOKEN"
assert_status 200 'GET /api/notes?pinned=1 → 200'
assert_json 'закреплённых 2: Расписание сессии и План на неделю' \
  'd.total === 2 && d.items.every((n) => n.pinned === true) && d.items.map((n) => n.title).sort().join("|") === "План на неделю|Расписание сессии"'

request GET /categories "" "$TOKEN"
assert_status 200 'GET /api/categories → 200'
assert_json '4 категории макета с нужными цветами, порядком и count' \
  'd.map((c) => [c.name, c.color, c.count].join("/")).join("|") === "Учёба/#4C6FFF/4|Личное/#22C55E/5|Покупки/#F59E0B/2|Идеи/#8B5CF6/2"'
assert_json 'сумма count по категориям = числу неудалённых заметок (13)' \
  'd.reduce((sum, c) => sum + c.count, 0) === 13'
UCHEDA_ID=$(json_field 'd.find((c) => c.name === "Учёба").id') || UCHEDA_ID=""

request GET "/notes?categoryId=$UCHEDA_ID" "" "$TOKEN"
assert_status 200 'GET /api/notes?categoryId=<Учёба> → 200'
assert_json 'фильтр по категории вернул только «Учёбу» (4 заметки)' \
  'd.total === 4 && d.items.every((n) => n.category && n.category.name === "Учёба")'

request GET "/notes?q=$(urlencode 'когнитивные')" "" "$TOKEN"
assert_status 200 'GET /api/notes?q=когнитивные → 200'
assert_json 'поиск по тексту нашёл «Конспект по психологии»' \
  'd.total === 1 && d.items.some((n) => n.title === "Конспект по психологии")'

request GET "/notes?q=$(urlencode 'КОГНИТИВНЫЕ')" "" "$TOKEN"
assert_status 200 'GET /api/notes?q=КОГНИТИВНЫЕ (другой регистр) → 200'
assert_json 'поиск не зависит от регистра' 'd.total === 1 && d.items.some((n) => n.title === "Конспект по психологии")'

request GET /tags "" "$TOKEN"
assert_status 200 'GET /api/tags → 200'
assert_json 'теги [{name,count}] без «#>», счётчики > 0' \
  'Array.isArray(d) && d.length > 5 && d.every((t) => typeof t.name === "string" && !t.name.startsWith("#") && Number.isInteger(t.count) && t.count > 0) && d.some((t) => t.name === "психология" && t.count === 1)'

request GET "/notes/$KONSPEKT_ID" "" "$TOKEN"
assert_status 200 'GET /api/notes/:id (Конспект по психологии) → 200'
assert_json 'заметка содержит category {id,name,color} и теги без «#»' \
  'd.title === "Конспект по психологии" && d.category.name === "Учёба" && d.category.color === "#4C6FFF" && d.tags.includes("психология") && d.tags.includes("лекция") && d.pinned === false && d.deletedAt === null'
assert_json 'preview = первые 140 символов body без переносов' \
  'd.preview.length === 140 && !d.preview.includes("\n") && d.body.replace(/\s+/g, " ").trim().startsWith(d.preview) && d.preview.startsWith("Лекция 12. Когнитивные искажения")'

# ── 3. Заметки: CRUD, фильтры, корзина, restore, hard delete ────────────────
section "3. Заметки: CRUD, фильтры, корзина, restore, hard delete"
cleanup_demo_test_data

request POST /notes '{"title":"API-проверка заметки","body":"Первая строка.\nВторая строка заметки для проверки preview.","tags":["#Тест","api"],"pinned":true,"categoryId":null}' "$TOKEN"
assert_status 201 'POST /api/notes (полное тело) → 201'
assert_json 'заметка создана: preview без переносов, теги без «#»/в нижнем регистре, pinned' \
  'd.title === "API-проверка заметки" && d.preview === "Первая строка. Вторая строка заметки для проверки preview." && JSON.stringify(d.tags) === JSON.stringify(["api","тест"]) && d.pinned === true && d.category === null'
NOTE_ID=$(json_field 'd.id') || NOTE_ID=""

LONG_BODY=$(node -e 'process.stdout.write("x".repeat(200))')
request POST /notes "{\"title\":\"API-проверка длинного preview\",\"body\":\"$LONG_BODY\"}" "$TOKEN"
assert_status 201 'POST /api/notes (body 200 символов) → 201'
assert_json 'preview обрезан ровно до 140 символов' 'd.preview.length === 140 && d.preview === "x".repeat(140)'
LONG_PREVIEW_ID=$(json_field 'd.id') || LONG_PREVIEW_ID=""

request POST /notes '{"title":"","body":"пусто"}' "$TOKEN"
assert_status 400 'POST /api/notes с пустым title → 400'
assert_json 'код VALIDATION и поле title' 'd.error.code === "VALIDATION" && !!d.error.fields.title'

request POST /notes '{"title":"   "}' "$TOKEN"
assert_status 400 'POST /api/notes с title из пробелов → 400'
assert_json 'код VALIDATION' 'd.error.code === "VALIDATION"'

LONG_TITLE=$(node -e 'process.stdout.write("я".repeat(121))')
request POST /notes "{\"title\":\"$LONG_TITLE\"}" "$TOKEN"
assert_status 400 'POST /api/notes с title из 121 символа → 400'
assert_json 'код VALIDATION и поле title' 'd.error.code === "VALIDATION" && !!d.error.fields.title'

TOO_MANY_TAGS=$(node -e 'process.stdout.write(JSON.stringify(Array.from({ length: 11 }, (_, i) => "тег" + i)))')
request POST /notes "{\"title\":\"API-проверка тегов\",\"tags\":$TOO_MANY_TAGS}" "$TOKEN"
assert_status 400 'POST /api/notes с 11 тегами → 400'
assert_json 'код VALIDATION и поле tags' 'd.error.code === "VALIDATION" && !!d.error.fields.tags'

EMPTY_UUID="00000000-0000-0000-0000-000000000000"
request POST /notes "{\"title\":\"API-проверка категории\",\"categoryId\":\"$EMPTY_UUID\"}" "$TOKEN"
assert_status 404 'POST /api/notes с несуществующей categoryId → 404'
assert_json 'код NOT_FOUND' 'd.error.code === "NOT_FOUND"'

request GET "/notes/$NOTE_ID" "" "$TOKEN"
assert_status 200 'GET /api/notes/:id созданной заметки → 200'
assert_json 'поля заметки соответствуют созданным' 'd.title === "API-проверка заметки" && d.category === null'

request PATCH "/notes/$NOTE_ID" '{"title":"API-проверка обновлённая","body":"Обновлённый текст","pinned":false,"tags":["обновлённый"],"categoryId":null}' "$TOKEN"
assert_status 200 'PATCH /api/notes/:id → 200'
assert_json 'заметка обновлена, теги заменены' \
  'd.title === "API-проверка обновлённая" && d.body === "Обновлённый текст" && d.pinned === false && JSON.stringify(d.tags) === JSON.stringify(["обновлённый"])'
assert_json 'updatedAt — ISO-строка' 'typeof d.updatedAt === "string" && !Number.isNaN(Date.parse(d.updatedAt))'

request PATCH "/notes/$NOTE_ID" '{"title":""}' "$TOKEN"
assert_status 400 'PATCH /api/notes/:id с пустым title → 400'
request PATCH "/notes/$NOTE_ID" '{}' "$TOKEN"
assert_status 400 'PATCH /api/notes/:id с пустым телом → 400'
request PATCH "/notes/$EMPTY_UUID" '{"title":"нет такой"}' "$TOKEN"
assert_status 404 'PATCH несуществующей заметки → 404'
request PATCH "/notes/$NOTE_ID" '{"title":"чужое"}' "$TEMP_TOKEN"
assert_status 404 'PATCH чужой заметки → 404 (данные другого пользователя недоступны)'

request POST /notes '{"title":"API-проверка в корзине"}' "$TOKEN"
assert_status 201 'POST /api/notes второй тестовой заметки → 201'
TRASH_NOTE_ID=$(json_field 'd.id') || TRASH_NOTE_ID=""

request DELETE "/notes/$TRASH_NOTE_ID" "" "$TOKEN"
assert_status 204 'DELETE /api/notes/:id (мягкое удаление) → 204'
assert_body_empty 'DELETE заметки'

request GET '/notes?trash=1' "" "$TOKEN"
assert_json 'удалённая заметка в корзине, всего в корзине 4' \
  'd.total === 4 && d.items.some((n) => n.id === "'"$TRASH_NOTE_ID"'")'
request GET /notes "" "$TOKEN"
assert_json 'в основном списке удалённой заметки нет (15 активных)' \
  'd.total === 15 && !d.items.some((n) => n.id === "'"$TRASH_NOTE_ID"'")'

request POST "/notes/$TRASH_NOTE_ID/restore" "" "$TOKEN"
assert_status 200 'POST /api/notes/:id/restore → 200'
assert_json 'deletedAt сброшен в null' 'd.deletedAt === null && d.id === "'"$TRASH_NOTE_ID"'"'

request GET /notes "" "$TOKEN"
assert_json 'восстановленная заметка вернулась в список' 'd.items.some((n) => n.id === "'"$TRASH_NOTE_ID"'")'

request DELETE "/notes/$TRASH_NOTE_ID" "" "$TOKEN"
assert_status 204 'DELETE заметки повторно (снова в корзину) → 204'
request DELETE "/notes/$TRASH_NOTE_ID/hard" "" "$TOKEN"
assert_status 204 'DELETE /api/notes/:id/hard → 204'
assert_body_empty 'hard delete'
request GET "/notes/$TRASH_NOTE_ID" "" "$TOKEN"
assert_status 404 'GET удалённой навсегда заметки → 404'
assert_json 'код NOT_FOUND' 'd.error.code === "NOT_FOUND"'

request DELETE "/notes/$EMPTY_UUID" "" "$TOKEN"
assert_status 404 'DELETE несуществующей заметки → 404'

request POST /notes/trash/clear "" "$TOKEN"
assert_status 204 'POST /api/notes/trash/clear (демо-корзина) → 204'
assert_body_empty 'trash/clear'

# trash/clear удалил 3 демо-заметки из корзины — возвращаем демо-данные сидом.
( cd "$SERVER_DIR" && node prisma/seed.js >/dev/null 2>&1 ) || fail 'не удалось пересоздать демо-данные после trash/clear'

request GET '/notes?trash=1' "" "$TOKEN"
assert_status 200 'GET /api/notes?trash=1 после пересоздания демо-данных → 200'
assert_json 'корзина демо-аккаунта снова содержит 3 заметки' 'd.total === 3'

request GET '/notes?pinned=abc' "" "$TOKEN"
assert_status 400 'GET /api/notes?pinned=abc (не 0/1) → 400'
assert_json 'код VALIDATION' 'd.error.code === "VALIDATION"'

request GET '/notes?categoryId=not-a-uuid' "" "$TOKEN"
assert_status 400 'GET /api/notes?categoryId=not-a-uuid → 400'
assert_json 'код VALIDATION' 'd.error.code === "VALIDATION"'

request GET '/notes/not-a-uuid' "" "$TOKEN"
assert_status 400 'GET /api/notes/not-a-uuid → 400 (валидация параметра)'
assert_json 'код VALIDATION' 'd.error.code === "VALIDATION"'

# ── 4. Категории: CRUD и перенос заметок в «без категории» ─────────────────
section "4. Категории: CRUD, подсчёт, удаление с обнулением категории"
request POST /categories '{"name":"API-проверка категория","color":"#112233"}' "$TOKEN"
assert_status 201 'POST /api/categories → 201'
assert_json 'новая категория с count=0' \
  'd.name === "API-проверка категория" && d.color === "#112233" && d.count === 0'
CATEGORY_ID=$(json_field 'd.id') || CATEGORY_ID=""

request POST /categories '{"name":"API-проверка категория","color":"#112233"}' "$TOKEN"
assert_status 409 'POST /api/categories с занятым названием → 409'
assert_json 'код CONFLICT' 'd.error.code === "CONFLICT"'

request POST /categories '{"name":"API-проверка цвет","color":"blue"}' "$TOKEN"
assert_status 400 'POST /api/categories с невалидным цветом → 400'
assert_json 'код VALIDATION и поле color' 'd.error.code === "VALIDATION" && !!d.error.fields.color'

request PATCH "/categories/$CATEGORY_ID" '{"name":"API-проверка категория 2","color":"#445566"}' "$TOKEN"
assert_status 200 'PATCH /api/categories/:id → 200'
assert_json 'категория обновлена' 'd.name === "API-проверка категория 2" && d.color === "#445566"'

request POST /notes "{\"title\":\"API-проверка заметки в категории\",\"categoryId\":\"$CATEGORY_ID\"}" "$TOKEN"
assert_status 201 'POST /api/notes с categoryId тестовой категории → 201'
CATEGORY_NOTE_ID=$(json_field 'd.id') || CATEGORY_NOTE_ID=""

request GET /categories "" "$TOKEN"
assert_json 'count тестовой категории = 1' 'd.find((c) => c.id === "'"$CATEGORY_ID"'").count === 1'

request DELETE "/categories/$CATEGORY_ID" "" "$TOKEN"
assert_status 204 'DELETE /api/categories/:id → 204'
assert_body_empty 'DELETE категории'

request GET "/notes/$CATEGORY_NOTE_ID" "" "$TOKEN"
assert_status 200 'GET заметки после удаления её категории → 200'
assert_json 'заметка осталась, category = null (перенесена в «без категории»)' 'd.category === null'

request GET /categories "" "$TOKEN"
assert_json 'снова 4 категории макета, в категориях всё те же 13 демо-заметок' \
  'd.length === 4 && d.reduce((sum, c) => sum + c.count, 0) === 13'
request GET /notes "" "$TOKEN"
assert_json 'заметка без категории осталась активной (всего 14)' 'd.total === 14'

request PATCH "/categories/$EMPTY_UUID" '{"name":"нет"}' "$TOKEN"
assert_status 404 'PATCH несуществующей категории → 404'
request DELETE "/categories/$EMPTY_UUID" "" "$TOKEN"
assert_status 404 'DELETE несуществующей категории → 404'

# ── 5. Корзина временного пользователя (очистка) ──────────────────────────
section "5. Корзина: clear на временном пользователе"
request GET /notes "" "$TEMP_TOKEN"
assert_json 'у временного пользователя пусто' 'd.total === 0 && d.items.length === 0'

request POST /notes '{"title":"API-проверка временная 1"}' "$TEMP_TOKEN"
assert_status 201 'POST заметки временного пользователя → 201'
TEMP_NOTE_1=$(json_field 'd.id') || TEMP_NOTE_1=""
request POST /notes '{"title":"API-проверка временная 2"}' "$TEMP_TOKEN"
assert_status 201 'POST второй заметки временного пользователя → 201'
TEMP_NOTE_2=$(json_field 'd.id') || TEMP_NOTE_2=""

request DELETE "/notes/$TEMP_NOTE_1" "" "$TEMP_TOKEN"
assert_status 204 'DELETE заметки временного пользователя → 204'
request DELETE "/notes/$TEMP_NOTE_2" "" "$TEMP_TOKEN"
assert_status 204 'DELETE второй заметки временного пользователя → 204'

request GET '/notes?trash=1' "" "$TEMP_TOKEN"
assert_json 'у временного пользователя в корзине 2 заметки' 'd.total === 2'

request POST /notes/trash/clear "" "$TEMP_TOKEN"
assert_status 204 'POST /api/notes/trash/clear временного пользователя → 204'

request GET '/notes?trash=1' "" "$TEMP_TOKEN"
assert_json 'корзина временного пользователя пуста' 'd.total === 0 && d.items.length === 0'

request GET '/notes?trash=1' "" "$TOKEN"
assert_json 'корзина демо-аккаунта не затронута очисткой (3 заметки)' 'd.total === 3'

# ── 6. Общие ошибки, CORS, формат ответа ──────────────────────────────────
section "6. Общие ошибки, CORS, формат"
request GET '/nope' "" "$TOKEN"
assert_status 404 'GET неизвестного маршрута → 404'
assert_json 'код NOT_FOUND' 'd.error.code === "NOT_FOUND"'

request POST /auth/login '{"email": bad json'
assert_status 400 'POST /auth/login с битым JSON → 400'
assert_json 'код VALIDATION' 'd.error.code === "VALIDATION"'

CORS_STATUS=$(curl -sS -o /dev/null -D "$HEADERS" -w '%{http_code}' -X OPTIONS "$API/notes" \
  -H 'Origin: http://localhost:5173' -H 'Access-Control-Request-Method: GET' 2>/dev/null) || CORS_STATUS="000"
if { [ "$CORS_STATUS" = "204" ] || [ "$CORS_STATUS" = "200" ]; } && grep -qi 'access-control-allow-origin' "$HEADERS"; then
  pass "CORS preflight OPTIONS /api/notes → HTTP $CORS_STATUS с Access-Control-Allow-Origin"
else
  fail "CORS preflight: HTTP $CORS_STATUS, заголовок Access-Control-Allow-Origin не найден"
fi

request GET /notes "" "$TOKEN"
assert_header 'ответы API отдаются с Content-Type: application/json' 'content-type: application/json'

# ── 7. Уборка тестовых данных ──────────────────────────────────────────────
section "7. Уборка тестовых данных"
cleanup_demo_test_data
request DELETE "/notes/$CATEGORY_NOTE_ID/hard" "" "$TOKEN"
request DELETE "/notes/$LONG_PREVIEW_ID/hard" "" "$TOKEN"
request DELETE "/notes/$NOTE_ID/hard" "" "$TOKEN"

request GET /notes "" "$TOKEN"
assert_json 'демо-данные вернулись к базовым 13 активным заметкам' 'd.total === 13'
request GET '/notes?trash=1' "" "$TOKEN"
assert_json 'в корзине снова 3 демо-заметки' 'd.total === 3'
request GET /categories "" "$TOKEN"
assert_json 'категорий снова 4, сумма count = 13' \
  'd.length === 4 && d.reduce((sum, c) => sum + c.count, 0) === 13'

# ─────────────────────────────────────────────────────────────────────────────
printf '\n%s────────────────────────────────────────────%s\n' "$C_BOLD" "$C_OFF"
if [ "$FAIL" -eq 0 ]; then
  printf '%sИтого: %d проверок, все прошли%s\n' "$C_GREEN" "$CHECKS" "$C_OFF"
  exit 0
fi
printf '%sИтого: %d проверок, провалено %d%s\n' "$C_RED" "$CHECKS" "$FAIL" "$C_OFF"
exit 1
