// Healthcheck контейнера api: пробует HTTPS, затем HTTP.
// Нужен, потому что API работает по HTTPS на сервере и по HTTP в разработке.
// Самоподписанный/локальный сертификат проверять не нужно — это локальный порт контейнера.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const urls = ['https://127.0.0.1:4000/api/health', 'http://127.0.0.1:4000/api/health'];

for (const url of urls) {
  try {
    const response = await fetch(url);
    process.exit(response.ok ? 0 : 1);
  } catch {
    // пробуем следующий вариант
  }
}

process.exit(1);
