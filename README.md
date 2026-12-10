# Заметки — приложение для заметок

Учебный проект

Приложение для хранения и организации учебных и личных заметок: категории, теги, поиск
по тексту, закрепление и корзина. Курсовая работа «Проектирование интерфейса приложения
для хранения заметок» (Осокина О. С., РТУ МИРЭА).

**Опубликовано:** [lososkina.github.io/notes-app](https://lososkina.github.io/notes-app/) ·
API — `https://mellifluous-froyo-e484aa.netlify.app/api`
**Демо:** `o.osokina@stud.edu.ru` / `notes12345`

## Стек

| Слой | Технологии |
| --- | --- |
| Фронтенд | React 18, Vite 5, React Router 6, свои CSS-переменные, lucide-react |
| Состояние | Context API (авторизация, категории, фильтры, уведомления) |
| Бэкенд | Node.js 22, Express 5, Prisma 6, PostgreSQL 17, JWT, zod |
| Публикация | Интерфейс — GitHub Pages, API — Netlify Functions, база — Netlify Database |

## Запуск

Нужны Node.js 20.19+ и Docker (для PostgreSQL).

```bash
# 1. База
docker compose up -d db        # PostgreSQL 17 на 127.0.0.1:55432
cd backend
cp .env.example .env
npm install
npx prisma db push             # схема
npm run seed                   # демо-данные

# 2. API
npm run dev                    # http://localhost:4000/api/health

# 3. Интерфейс
cd ../frontend
npm install
npm run dev                    # http://localhost:5173
npm run build                  # сборка в dist/
```

## Публикация

API собирается из `netlify.toml`: base `backend`, функции `netlify/functions`, редирект
`/api/*` на функцию. Переменные окружения проекта Netlify: `DATABASE_URL`, `JWT_SECRET`,
`CORS_ORIGIN=https://lososkina.github.io`, `NODE_ENV=production`, `UPLOAD_DIR=/tmp/uploads`.

Интерфейс публикует workflow `.github/workflows/pages.yml`; адрес API берётся из переменной
репозитория `API_URL`.

Пуш в `main` пересобирает обе части: Netlify — API, GitHub Pages — статику. Загрузка картинок
на Netlify пока не работает: у функций нет постоянного диска.
