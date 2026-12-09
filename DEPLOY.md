# Развёртывание «Заметки» на VPS с доменом

Боевая схема: **домен → A-запись на IP VPS → Docker Compose (db + api + web) → Caddy с автоматическим HTTPS**.
Наружу открыты только 80 и 443; база, API и nginx-контейнер доступны лишь внутри docker-сети.

Локальный запуск описан в [README.md](README.md).

---

## 0. Что нужно

- VPS с публичным IPv4 (Ubuntu 22.04/24.04), root или sudo;
- домен, купленный у регистратора;
- свободные порты 80/443 (проверить: `ss -ltnp | grep -E ':80|:443'`);
- ~1 ГБ RAM (стек с Postgres и сборкой занимает меньше).

## 1. Домен и DNS

В панели регистратора создайте записи:

| Тип | Имя | Значение | TTL |
|-----|-----|----------|-----|
| A | `@` (или `notes`) | IP вашего VPS | 300 |
| CNAME | `www` | `notes.example.ru` | 300 |

Проверка (должен вернуться IP сервера, повторить через 10–15 минут, если пусто):

```bash
dig +short notes.example.ru
```

Пока A-запись не работает, Caddy не сможет получить сертификат — это первое, что проверяется при проблемах.

### Если домен в зоне .dev или .app

`.dev` и `.app` — TLD из списка HSTS-preload Google Registry: браузеры открывают такие домены
**только по HTTPS** и не делают исключений. Для нашего стека это не проблема (он и так работает
только через Caddy с TLS), но есть три следствия:

1. **Порт 80 всё равно нужен** — не для браузеров, а для ACME-проверки Let's Encrypt (HTTP-01).
   Если провайдер закрывает 80, Caddy автоматически переключится на TLS-ALPN-01 через 443.
2. **`http://`-ссылки публиковать нельзя**: браузер молча поднимет их до HTTPS, а если сертификат
   ещё не выдан — покажет жёсткую ошибку вместо редиректа. Публикуйте только `https://`.
3. **Проверяйте curl-ом до анонса ссылки**: `curl -I https://notes.example.ru` — если тут ошибка,
   у пользователей её не обойти переходом на http.

Локально такие имена (`notes.dev` в `/etc/hosts`) браузеры теперь тоже блокируют: для локальной
разработки используйте `localhost` или поддомен своего домена (`stage.example.ru`).

### Если домена пока нет: бесплатные поддомены

Сервисы вроде [DigitalPlat FreeDomain](https://github.com/DigitalPlatDev/FreeDomain) выдают
бесплатный поддомен (например `notes.dpdns.org`) с делегированием NS на ваш DNS-провайдер.

Работает это только для зон, включённых в [Public Suffix List](https://publicsuffix.org/list/public_suffix_list.dat):
Let's Encrypt не выдаёт сертификаты на имена, которые не являются «регистрируемым доменом» по PSL.
У DigitalPlat на момент проверки в PSL есть `dpdns.org`, `us.kg`, `qzz.io`, `xx.kg`;
**`qd.je` в PSL нет — сертификат на такой поддомен не выпустят**.

Порядок: регистрация на их панели → добавить зону в Cloudflare (бесплатный план) → прописать
выданные Cloudflare NS в панели DigitalPlat → A-запись на IP сервера → `DOMAIN=<ваш>.dpdns.org`
в `.env` → `docker compose -f docker-compose.prod.yml up -d --build`.

Ограничения: поддомен не принадлежит вам (его могут отозвать, а сервис — закрыться), он не годится
для боевого продукта или диплома с долгим сроком жизни, и такие зоны чаще попадают в блок-листы
антиспама. Для демонстрации работающего стенда и защиты курсовой — приемлемо; для постоянной
публикации берите платный домен (`.ru` или `.dev`).

## 2. Подготовка сервера

```bash
# обновление и базовый фаервол
apt update && apt upgrade -y
apt install -y ufw git curl
ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp && ufw --force enable

# Docker + Compose (официальный скрипт)
curl -fsSL https://get.docker.com | sh
docker --version && docker compose version
```

## 3. Код проекта

```bash
mkdir -p /opt/notes && cd /opt/notes
git clone <адрес-репозитория> .
# либо с локальной машины: rsync -av --exclude node_modules notes-app/ root@<IP>:/opt/notes/
```

Нужен только каталог проекта (`client/`, `server/`, `caddy/`, оба compose-файла, `.env.example`).

## 4. Переменные окружения

```bash
cd /opt/notes
cp .env.example .env
nano .env
```

Заполните:

```dotenv
DOMAIN=notes.example.ru            # ваш домен из шага 1
ACME_EMAIL=you@example.ru          # для писем о продлении сертификата
POSTGRES_PASSWORD=<24+ случайных символа>
JWT_SECRET=<openssl rand -hex 32>
SEED_ON_START=1                    # ТОЛЬКО при первом запуске
```

Сгенерировать секреты:

```bash
openssl rand -hex 32   # JWT_SECRET
openssl rand -base64 24 # POSTGRES_PASSWORD
```

`.env` содержит секреты: права `chmod 600 .env`, в git он не попадает.

## 5. Первый запуск

```bash
cd /opt/notes
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f api   # ждём "[notes-api] слушает ..."
```

При первом старте: `prisma db push` создаёт схему, `SEED_ON_START=1` наполняет базу демо-данными
(4 категории, 16 заметок, демо-аккаунт). В логах Caddy видно, как выпускается сертификат
(`certificate obtained successfully`).

**Сразу после первого запуска выключите сид** — иначе каждый рестарт API будет перезаписывать данные:

```bash
sed -i 's/^SEED_ON_START=1/SEED_ON_START=0/' .env
docker compose -f docker-compose.prod.yml up -d api
```

## 6. Проверка

```bash
curl -I https://notes.example.ru              # 200, HTTPS без предупреждений
curl -s https://notes.example.ru/api/health   # {"status":"ok"}
curl -I http://notes.example.ru               # 308 на https
```

В браузере: `https://notes.example.ru` → вход `o.osokina@stud.edu.ru` / `notes12345` → создать заметку.
Проверьте, что после `sudo reboot` всё поднимается само:

```bash
sudo reboot
# после загрузки:
docker compose -f docker-compose.prod.yml ps
```

## 7. Обновление версии

```bash
cd /opt/notes
git pull
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml logs -f api
```

Бэкап перед обновлением:

```bash
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U notes notes > backup-$(date +%F).sql
```

## 8. Бэкапы базы (cron)

Скрипт `/opt/notes/backup.sh`:

```bash
#!/bin/sh
set -e
cd /opt/notes
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U notes notes \
  | gzip > /var/backups/notes-$(date +%F-%H%M).sql.gz
find /var/backups -name 'notes-*.sql.gz' -mtime +14 -delete
```

```bash
chmod +x /opt/notes/backup.sh
echo "15 3 * * * /opt/notes/backup.sh" | crontab -
```

Восстановление:

```bash
gunzip -c /var/backups/notes-2026-11-25-0315.sql.gz \
  | docker compose -f docker-compose.prod.yml exec -T db psql -U notes notes
```

## 8.1. Ежедневная проверка и мониторинг

Сертификат продлевает сам Caddy, но проверить, что сайт жив и сертификат не протух, можно за 10 секунд:

```bash
./scripts/check-domain.sh notes.example.ru 203.0.113.7
```

Скрипт проверяет: DNS (и совпадение с ожидаемым IP), HTTPS-код, срок сертификата (тревога, если
меньше 14 дней), редирект с http, ответ `/api/health` и наличие разметки приложения. Код возврата
`0` — всё работает, `1` — есть проблемы.

Чтобы не проверять вручную, в проекте есть готовый workflow
[.github/workflows/uptime.yml](.github/workflows/uptime.yml): GitHub Actions запускает тот же
скрипт каждый день в 06:00 UTC и присылает письмо, если что-то упало. Настройка один раз:
Settings → Secrets and variables → Actions → вкладка **Variables** → добавить `SITE_URL`
(например `https://notes.example.ru`). Запуск вручную — кнопка *Run workflow*.

Если сайт на бесплатном поддомене, добавьте календарное напоминание проверить срок/статус
у сервиса-владельца зоны: у поддомена нет автопродления, и о потере имени вы узнаете
только по упавшей проверке.

## 8.2. Вариант: фронтенд на GitHub Pages, API и база на сервере

Раздельная схема: статика SPA живёт на GitHub Pages (бесплатно, CDN, HTTPS), а Express, Prisma
и PostgreSQL — на вашем VPS. Работает, но требует трёх условий.

**1. У API должен быть HTTPS-адрес.** GitHub Pages отдаётся по HTTPS, поэтому браузер заблокирует
запросы к `http://<IP>:4000` (mixed content). Значит, API тоже публикуется через домен и Caddy —
подойдёт поддомен (`api.example.ru`) или второй бесплатный поддомен.

**2. Клиент собирается с абсолютным адресом API.** В `.env` клиента (или в переменных CI):

```bash
VITE_API_URL=https://api.example.ru/api
VITE_BASE=/имя-репозитория/   # только для project-сайта; при своём домене на Pages — "/"
```

**3. Сервер разрешает origin Pages.** В `.env` сервера:

```dotenv
CORS_ORIGIN=https://<логин>.github.io
```

и `docker compose -f docker-compose.prod.yml up -d api`. Origin указывается без пути к репозиторию.
Пустое значение разрешает все источники (режим «фронт и API за одним nginx»).

Публикация готовится workflow [.github/workflows/pages.yml](.github/workflows/pages.yml):
Settings → Variables → `API_URL` (обязательно) и при необходимости `PAGES_BASE`. Workflow собирает
`client/`, копирует `index.html` в `404.html` (иначе прямые ссылки вида `/notes/new` дадут 404 —
Pages не умеет SPA-роутинг) и выкладывает артефакт на Pages.

Ограничения: Pages — только статика (SSR нет, у нас его и нет), репозиторий должен быть публичным
для бесплатного плана, а лимиты — 1 ГБ сайта и ~100 ГБ трафика в месяц.

**Что проще:** если VPS уже есть и на нём Caddy, держать фронт и API на одном домене (как в
разделах 1–8) — не нужны ни CORS, ни абсолютный `VITE_API_URL`, ни две разные публикации.
Pages имеет смысл, когда сервер нужен только под API.

## 9. Устройство стека

| Сервис | Образ | Наружу | Роль |
|--------|-------|--------|------|
| `caddy` | caddy:2-alpine | 80, 443 | TLS, HTTPS-редирект, security-заголовки, прокси на `web` |
| `web` | nginx + сборка Vite | нет | статика SPA, прокси `/api` на `api` |
| `api` | node:24-alpine | нет | Express + Prisma |
| `db` | postgres:17-alpine | нет | PostgreSQL, том `notes-db-data` |
| `api` | node:24-alpine | нет | Express + Prisma; том `notes-uploads` — картинки из заметок |

Картинки из редактора лежат в томе `notes-uploads` (в контейнере — `/app/uploads`).
В бэкап базы они не входят: если нужен полный бэкап, архивируйте том отдельно:
`docker run --rm -v notes-app_notes-uploads:/data -v $(pwd):/backup alpine tar czf /backup/uploads-$(date +%F).tar.gz -C /data .`

Сертификаты Let's Encrypt хранятся в томе `caddy-data` и продлеваются Caddy автоматически.

## 10. Если что-то не так

| Симптом | Причина и решение |
|---|---|
| Caddy не выдаёт сертификат | A-запись ещё не обновилась (`dig`), либо порт 80 закрыт фаерволом/провайдером |
| `ERR_CONNECTION_REFUSED` | контейнеры не подняты: `docker compose -f docker-compose.prod.yml ps`, логи `caddy` |
| «too many failed authorizations» | исчерпан лимит Let's Encrypt на домен; подождать или использовать staging-окружение Caddy |
| 502 на `/api` | упал `api`: `docker compose ... logs api`; чаще всего неверный `POSTGRES_PASSWORD`/`DATABASE_URL` |
| пустые страницы после логина | старый `JWT_SECRET` в браузере: выйти и войти заново |
| порт 80 занят | остановить системный nginx/apache: `systemctl disable --now nginx` |

## 11. Альтернатива без Caddy

Если нужен привычный nginx на хосте: уберите сервис `caddy` из `docker-compose.prod.yml`,
опубликуйте `web` как `127.0.0.1:8080:80` и настройте хостовый nginx как TLS-терминатор
с сертификатом от `certbot --nginx -d notes.example.ru`. Конфиг — в [nginx/default.conf](nginx/default.conf)
(директивы `listen`/`ssl` добавляются на хосте).
