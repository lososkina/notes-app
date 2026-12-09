# «Заметки» — веб-приложение для хранения заметок

Учебный проект к курсовой работе «Проектирование интерфейса приложения для хранения заметок»
(Осокина О. С., РТУ МИРЭА, дисциплина «Тенденции проектирования графических пользовательских интерфейсов»).

Стек: **React 18 + Vite** (клиент) · **Express 5 + Prisma + PostgreSQL** (сервер) · JWT-авторизация ·
Docker Compose + nginx для публикации.

## Что умеет

- вход и регистрация с валидацией, JWT-сессия в localStorage;
- заметки: создание, правка, мягкое удаление в корзину, восстановление, окончательное удаление;
- форматирование текста в редакторе: жирный, курсив, подчёркнутый, списки, ссылки
  (разметка сохраняется в `body`, сервер пропускает только безопасный HTML);
- изображения в заметке тремя способами: файл с компьютера, вставка из буфера обмена,
  вставка по ссылке — загруженные файлы хранятся на сервере (до 5 МБ, PNG/JPEG/WEBP/GIF);
- категории с цветными метками и счётчиками, теги, закрепление на главной;
- поиск по заголовку и тексту, фильтр по категории;
- состояния загрузки (скелетоны), ошибки с повтором, пустых списков;
- адаптивная вёрстка: от 1440 px до мобильного 390 px (нижняя панель, FAB).

Экраны повторяют макет из Pixso: вход, главная, редактор, категории, корзина, мобильная главная.

## Структура

```
notes-app/
├── client/           React + Vite (SPA, /api через proxy)
├── server/           Express + Prisma + PostgreSQL
│   ├── prisma/       schema.prisma, seed.js
│   ├── src/          routes, middleware, lib
│   └── test/         api-check.sh — 127 curl-проверок API
├── nginx/            конфиг для публикации
├── docker-compose.yml
├── API.md            контракт REST API
└── DEPLOY.md         развёртывание на сервере, HTTPS, бэкапы
```

## Быстрый запуск (локально)

Нужны Node 20+ и Docker (для PostgreSQL).

```bash
cd notes-app

# 1. База данных (порт 55432, чтобы не конфликтовать с локальным Postgres на 5432)
docker compose up -d db

# 2. Сервер
cd server
npm install
cp .env.example .env          # если .env ещё нет
npx prisma db push            # схема
npm run seed                  # демо-данные
npm run dev                   # http://localhost:4000/api

# 3. Клиент (в другом терминале)
cd ../client
npm install
npm run dev                   # http://localhost:5173
```

Демо-аккаунт: `o.osokina@stud.edu.ru` / `notes12345`.
Демо-данные: 4 категории, 16 заметок (2 закреплённые, 3 в корзине).

## Полный запуск в Docker

```bash
cd notes-app
docker compose up -d --build
# приложение: http://localhost:8080
# API:        http://localhost:8080/api/health
```

Контейнеры: `notes-db` (PostgreSQL), `notes-api` (Express), `notes-web` (nginx + сборка Vite).
При старте api выполняет `prisma db push` и идемпотентный seed.

## Проверки

```bash
# API: все маршруты контракта, включая ошибки 400/401/404/409
cd server && npm run test:api

# сборка клиента
cd client && npm run build

# живой сайт: DNS, HTTPS, сертификат, API (локально: ALLOW_HTTP=1 ./scripts/check-domain.sh localhost:8080)
./scripts/check-domain.sh notes.example.ru
```

## Вариант: фронтенд на GitHub Pages

Статика SPA может жить на GitHub Pages, а API и база — на сервере:

```bash
# сборка для Pages (project-сайт /<репозиторий>/)
cd client
VITE_BASE="/notes-app/" VITE_API_URL="https://api.example.ru/api" npm run build
cp dist/index.html dist/404.html   # SPA-fallback для Pages
```

На сервере при этом задаётся `CORS_ORIGIN=https://<логин>.github.io`, а API публикуется по HTTPS
(иначе браузер заблокирует cross-origin запросы). Готовый workflow —
[.github/workflows/pages.yml](.github/workflows/pages.yml), подробности в
[DEPLOY.md](DEPLOY.md#82-вариант-фронтенд-на-github-pages-api-и-база-на-сервере).

## Опубликованное приложение

- Фронтенд (GitHub Pages): https://lososkina.github.io/notes-app/
- Бэкенд и база (Docker Compose, HTTPS): https://notes.89.110.70.208.nip.io
- Репозиторий: https://github.com/lososkina/notes-app

Демо-аккаунт: `o.osokina@stud.edu.ru` / `notes12345`.

## Публикация на сервере

Боевая схема — VPS + домен + Caddy с автоматическим HTTPS:

```bash
cd notes-app
cp .env.example .env        # DOMAIN, POSTGRES_PASSWORD, JWT_SECRET, SEED_ON_START=1
docker compose -f docker-compose.prod.yml up -d --build
# https://ваш-домен  → приложение
# после первого запуска: SEED_ON_START=0 в .env
```

Наружу открыты только 80/443: Caddy терминирует TLS и проксирует на nginx-контейнер, API и база
доступны лишь внутри docker-сети. Пошагово (DNS, фаервол, первый деплой, бэкапы, обновление,
разбор ошибок) — [DEPLOY.md](DEPLOY.md).

## Демо-аккаунт и данные

Сид пересоздаёт данные демо-пользователя при каждом `npm run seed` и при старте контейнера —
не храните в демо-аккаунте то, что не должно исчезнуть при перезапуске.
