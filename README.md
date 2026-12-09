# Заметки

Веб-приложение для хранения и организации учебных и личных заметок.
Курсовая работа «Проектирование интерфейса приложения для хранения заметок»
(Осокина О. С., РТУ МИРЭА, дисциплина «Тенденции проектирования графических пользовательских интерфейсов»).

**Опубликовано:**
- приложение — https://lososkina.github.io/notes-app/
- API и база — https://notes.89.110.70.208.nip.io
- демо-аккаунт: `o.osokina@stud.edu.ru` / `notes12345`

## Стек

- **frontend** — React 18, Vite 5, React Router 6, свои CSS-переменные (без UI-библиотек)
- **backend** — Node.js 24, Express 5, Prisma 6, PostgreSQL 17, JWT, zod
- **инфраструктура** — Docker Compose, HTTPS в Node (certbot для сертификатов), GitHub Actions

## Структура

```
.
├── backend/            Express API, Prisma, тесты API
│   ├── prisma/         схема и сид демо-данных
│   ├── src/            маршруты, middleware, утилиты
│   └── test/           api-check.sh — 127 проверок
├── frontend/           React + Vite, 8 маршрутов, адаптив
├── scripts/            check-domain.sh — проверка опубликованного сайта
├── .github/workflows/  pages.yml (GitHub Pages), uptime.yml (мониторинг)
├── docker-compose.yml  db + api (HTTPS терминирует сам Node)
├── .env.example        шаблон переменных окружения
└── README.md
```

## Запуск

Полный стек в Docker (как на сервере):

```bash
cp .env.example .env      # POSTGRES_PASSWORD, JWT_SECRET, SEED_ON_START=1, API_PORT=4000, TLS_CERT/TLS_KEY пустые
docker compose up -d --build
# API: http://localhost:4000/api/health
# фронтенд отдаёт GitHub Pages, локально — npm run dev в каталоге frontend
```

Разработка:

```bash
docker compose up -d db          # только база, порт 127.0.0.1:55432

cd backend
npm install
npx prisma db push
npm run seed                     # демо-данные
npm run dev                      # API на http://localhost:4000

cd ../frontend
npm install
npm run dev                      # клиент на http://localhost:5173
```

## Проверки

```bash
cd backend && npm run test:api                    # 127 проверок API
cd frontend && npm run build                      # сборка клиента
./scripts/check-domain.sh notes.89.110.70.208.nip.io   # живой сайт: DNS, HTTPS, сертификат, API
```

## API

Все маршруты под `/api`; кроме входа и регистрации нужен `Authorization: Bearer <token>`.

| Метод и путь | Назначение |
|---|---|
| POST `/api/auth/register`, `/api/auth/login` | регистрация и вход, возвращают JWT |
| GET `/api/auth/me` | текущий пользователь |
| POST `/api/auth/password` | смена пароля (нужен токен, текущий и новый пароль) |
| GET/POST `/api/notes`, PATCH/DELETE `/api/notes/:id` | список и CRUD заметок |
| POST `/api/notes/:id/restore`, DELETE `/api/notes/:id/hard` | корзина |
| GET `/api/categories`, GET `/api/tags` | категории и теги со счётчиками |
| POST `/api/uploads` | загрузка изображения (до 5 МБ, PNG/JPEG/WEBP/GIF) |

`body` заметки — HTML из редактора: сервер пропускает только безопасный набор тегов
(абзацы, списки, ссылки, изображения, базовое форматирование).

## Публикация

**GitHub Pages** — workflow `.github/workflows/pages.yml` собирает `frontend/` с адресом API
из переменной `API_URL` и выкладывает статику; `404.html` дублирует `index.html`, чтобы прямые
ссылки открывались. Переменные репозитория: `API_URL`, `PAGES_BASE`, `SITE_URL`.

**Сервер** — два сервиса, HTTPS терминирует сам API (как в FinTrack):

```bash
# 1. сертификат Let's Encrypt (порт 80 должен быть свободен)
certbot certonly --standalone -d notes.example.ru --agree-tos --register-unsafely-without-email

# 2. переменные и запуск
cp .env.example .env    # POSTGRES_PASSWORD, JWT_SECRET, CORS_ORIGIN,
                        # TLS_CERT/TLS_KEY = /etc/letsencrypt/live/<домен>/*.pem,
                        # CERTS_DIR=/etc/letsencrypt, API_PORT=443
docker compose up -d --build
docker compose logs -f api     # ждём "слушает https://..."

# 3. после первого запуска
sed -i 's/^SEED_ON_START=1/SEED_ON_START=0/' .env && docker compose up -d api
```

Продление сертификата — штатный `certbot.timer`; после продления контейнер перезапускается хуком
`/etc/letsencrypt/renewal-hooks/deploy/restart-notes-api.sh`:

```bash
#!/bin/sh
docker restart notes-api-1
```

Проверка опубликованного сайта — `scripts/check-domain.sh <домен>` (DNS, HTTPS, срок сертификата,
редирект, `/api/health`). Обновление — `git pull && docker compose up -d --build`.

Переменные `.env` не коммитятся: в репозитории только `.env.example`.
