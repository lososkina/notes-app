# Контракт API «Заметки»

Базовый префикс: `/api`. Формат — JSON, `Content-Type: application/json`.
Авторизация: `Authorization: Bearer <token>` для всех маршрутов, кроме `/auth/login` и `/auth/register`.

Ошибки всегда в виде:
```json
{ "error": { "code": "VALIDATION", "message": "Пароль должен быть не короче 8 символов", "fields": { "password": "..." } } }
```
Коды: `VALIDATION` (400), `UNAUTHORIZED` (401), `NOT_FOUND` (404), `CONFLICT` (409), `INTERNAL` (500).

## Auth

| Метод | Путь | Тело | Ответ 200 |
|---|---|---|---|
| POST | /api/auth/register | `{email, password, name}` | `{user:{id,email,name}, token}` |
| POST | /api/auth/login | `{email, password}` | `{user:{id,email,name}, token}` |
| GET | /api/auth/me | — | `{user:{id,email,name}}` |

Правила: email — валидный, уникальный (409 при повторе); пароль ≥ 8 символов; имя ≥ 2 символов.

## Категории

| Метод | Путь | Тело | Ответ |
|---|---|---|---|
| GET | /api/categories | — | `[{id,name,color,count}]` (count — число неудалённых заметок) |
| POST | /api/categories | `{name, color}` | `{id,name,color,count:0}` |
| PATCH | /api/categories/:id | `{name?, color?}` | `{id,name,color,count}` |
| DELETE | /api/categories/:id | — | `204` (заметки категории переносятся в категорию «Без категории»/обнуляются) |

## Заметки

Модель заметки в ответе:
```json
{
  "id": "uuid",
  "title": "Конспект по психологии",
  "body": "Лекция 12…",
  "preview": "Лекция 12… (первые 140 символов)",
  "category": { "id": "uuid", "name": "Учёба", "color": "#4C6FFF" },
  "tags": ["психология", "лекция"],
  "pinned": true,
  "deletedAt": null,
  "createdAt": "2026-11-24T11:32:00.000Z",
  "updatedAt": "2026-11-24T11:32:00.000Z"
}
```

| Метод | Путь | Параметры/тело | Ответ |
|---|---|---|---|
| GET | /api/notes | `?categoryId=&q=&pinned=1&trash=1` | `{items:[note], total}`; по умолчанию `trash=0` (без удалённых), сортировка: pinned desc, updatedAt desc |
| GET | /api/notes/:id | — | `note` |
| POST | /api/notes | `{title, body?, categoryId?, tags?:[string], pinned?:bool}` | `201 note` |
| PATCH | /api/notes/:id | `{title?, body?, categoryId?, tags?, pinned?}` | `note` |
| DELETE | /api/notes/:id | — | `204` (мягкое удаление: deletedAt = now) |
| POST | /api/notes/:id/restore | — | `note` (deletedAt = null) |
| DELETE | /api/notes/:id/hard | — | `204` (окончательное удаление) |
| POST | /api/notes/trash/clear | — | `204` (удалить все из корзины) |

Правила: `title` обязателен, 1–120 символов; `body` до 20000 символов текста; `tags` — до 10 строк, каждая ≤ 30 символов, хранятся без `#`, в ответе без `#`.

`body` — HTML из редактора (contenteditable). Сервер пропускает только безопасный набор разметки:
`b, strong, i, em, u, s, br, p, div, ul, ol, li, a, img, h1–h3, blockquote`. Остальные теги
экранируются, атрибуты отбрасываются; у `a` остаётся только `href`, у `img` — только `src`
и `alt`, оба обязаны быть `http(s)`-адресами. `preview` всегда содержит текст без разметки
(первые 140 символов) и используется в карточках списка.

## Изображения

| Метод | Путь | Тело | Ответ |
|---|---|---|---|
| POST | /api/uploads | `{dataUrl}` или `{base64, mimeType}` | `201 {url, size, mimeType}` |

- принимаются PNG, JPEG, WEBP, GIF, до **5 МБ** (проверяется по магическим байтам, не по расширению);
- SVG не принимается;
- ответ `url` — абсолютный адрес (`https://api.example.ru/uploads/<uuid>.png`), его и нужно
  вставлять в `body` заметки;
- файлы отдаются статикой по `/uploads/<uuid>.<ext>` с `X-Content-Type-Options: nosniff`
  и кешем 30 дней;
- в docker каталог `/app/uploads` смонтирован томом `notes-uploads`, файлы переживают
  перезапуск контейнера.

Ограничение размера запроса для этого маршрута — 8 МБ (base64 занимает на треть больше файла),
для остальных запросов — 256 КБ.

## Теги

| Метод | Путь | Ответ |
|---|---|---|
| GET | /api/tags | `[{name, count}]` (по неудалённым заметкам пользователя) |

## Проверка контракта (curl)

```bash
API=http://localhost:4000/api
TOKEN=$(curl -s -X POST $API/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"o.osokina@stud.edu.ru","password":"notes12345"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
curl -s $API/notes -H "Authorization: Bearer $TOKEN" | head -c 300
curl -s -X POST $API/notes -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"Проверка","body":"текст","categoryId":null,"tags":["тест"]}'
```

Демо-аккаунт после `seed`: `o.osokina@stud.edu.ru` / `notes12345`.
