#!/usr/bin/env bash
# Проверка опубликованного приложения «Заметки»: DNS, HTTPS, сертификат, API, редирект.
#
# Использование:
#   ./scripts/check-domain.sh notes.example.ru              # домен
#   ./scripts/check-domain.sh notes.example.ru 203.0.113.7  # домен + ожидаемый IP
#
# Код возврата: 0 — всё в порядке, 1 — есть проблемы.
# Для локальной отладки по http: ALLOW_HTTP=1 ./scripts/check-domain.sh localhost:8080

set -uo pipefail

TARGET="${1:?Укажите домен: ./scripts/check-domain.sh notes.example.ru}"
EXPECTED_IP="${2:-}"
ALLOW_HTTP="${ALLOW_HTTP:-0}"
# 1 — не проверять валидность сертификата (для локального стенда с самоподписанным TLS)
INSECURE="${INSECURE:-0}"
# минимальный запас по сертификату в днях: Let's Encrypt продлевает за 30 дней,
# тревога за 14 дней означает, что автопродление сломалось
CERT_MIN_DAYS="${CERT_MIN_DAYS:-14}"

# curl с проверкой сертификата по умолчанию; INSECURE=1 — только для локального стенда
curl_get() {
  if [[ "$INSECURE" == "1" ]]; then curl -sk "$@"; else curl -s "$@"; fi
}
FAIL=0

if [[ "$TARGET" == *":"* ]]; then
  HOST="${TARGET%%:*}"
  PORT="${TARGET##*:}"
else
  HOST="$TARGET"
  PORT="443"
fi

ok()  { printf '  \033[32m✓\033[0m %s\n' "$1"; }
bad() { printf '  \033[31m✗\033[0m %s\n' "$1"; FAIL=1; }
info(){ printf '    %s\n' "$1"; }

echo "Проверка ${TARGET}"
echo

# ---------- 1. DNS ----------
if [[ "$ALLOW_HTTP" == "1" ]]; then
  info "DNS пропущен (локальный режим)"
else
  if command -v getent >/dev/null 2>&1; then
    IPS="$(getent hosts "$HOST" | awk '{print $1}' | tr '\n' ' ')"
  elif command -v dig >/dev/null 2>&1; then
    IPS="$(dig +short "$HOST" A | tr '\n' ' ')"
  else
    IPS="$(host "$HOST" 2>/dev/null | awk '/has address/ {print $4}' | tr '\n' ' ')"
  fi
  IPS="$(echo "$IPS" | xargs)"
  if [[ -z "$IPS" ]]; then
    bad "DNS: $HOST не резолвится"
  else
    ok "DNS: $HOST → $IPS"
    if [[ -n "$EXPECTED_IP" ]] && [[ " $IPS " != *" $EXPECTED_IP "* ]]; then
      bad "DNS: ожидался IP $EXPECTED_IP, получено: $IPS (DNS ещё не разошёлся?)"
    fi
  fi
fi

# ---------- 2. HTTPS и сертификат ----------
if [[ "$ALLOW_HTTP" == "1" ]]; then
  URL="http://${TARGET}"
  CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 "$URL" 2>/dev/null || true)"
  [[ -z "$CODE" ]] && CODE=000
  [[ "$CODE" == "200" ]] && ok "HTTP / → 200" || bad "HTTP / → $CODE"
else
  URL="https://${TARGET}"
  CODE="$(curl_get -o /dev/null -w '%{http_code}' --max-time 15 "$URL" 2>/dev/null || true)"
  [[ -z "$CODE" ]] && CODE=000
  if [[ "$INSECURE" == "1" ]]; then
    [[ "$CODE" == "200" ]] && ok "HTTPS / → 200 (сертификат не проверялся: INSECURE=1)" || bad "HTTPS / → $CODE"
  else
    [[ "$CODE" == "200" ]] && ok "HTTPS / → 200 (сертификат валиден)" || bad "HTTPS / → $CODE"
  fi

  # срок действия сертификата
  CERT_END="$(echo | openssl s_client -servername "$HOST" -connect "${HOST}:${PORT}" 2>/dev/null \
              | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)"
  if [[ -n "${CERT_END:-}" ]]; then
    END_EPOCH="$(date -j -f "%b %d %T %Y %Z" "$CERT_END" +%s 2>/dev/null \
                 || date -d "$CERT_END" +%s 2>/dev/null || echo "")"
    if [[ -n "$END_EPOCH" ]]; then
      DAYS=$(( (END_EPOCH - $(date +%s)) / 86400 ))
      if [[ "$INSECURE" == "1" ]]; then
        info "сертификат стенда действителен ещё ${DAYS} дн. (внутренний CA, короткий срок — норма)"
      elif (( DAYS < CERT_MIN_DAYS )); then
        bad "сертификат истекает через ${DAYS} дн. (порог ${CERT_MIN_DAYS}) — Caddy должен был продлить, проверьте логи"
      else
        ok "сертификат действителен ещё ${DAYS} дн."
      fi
    fi
  else
    info "срок сертификата прочитать не удалось (openssl/SNI)"
  fi

  # http → https
  RCODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "http://${TARGET}" 2>/dev/null || true)"
  [[ -z "$RCODE" ]] && RCODE=000
  case "$RCODE" in
    301|302|307|308) ok "HTTP → HTTPS редирект ($RCODE)" ;;
    *) bad "HTTP не редиректит на HTTPS (получено $RCODE)" ;;
  esac
fi

# ---------- 3. API ----------
HEALTH="$(curl_get --max-time 10 "${URL}/api/health" || echo "")"
if [[ "$HEALTH" == *'"status"'* ]]; then
  ok "API /api/health → $HEALTH"
else
  bad "API /api/health не ответил (получено: ${HEALTH:-пусто})"
fi

# ---------- 4. Приложение ----------
BODY="$(curl_get --max-time 15 "$URL" || echo "")"
if [[ "$BODY" == *"Заметки"* ]] || [[ "$BODY" == *'id="root"'* ]]; then
  ok "HTML отдаётся, точка монтирования SPA найдена"
else
  bad "в ответе нет ожидаемой разметки приложения"
fi

echo
if (( FAIL == 0 )); then
  echo "Итог: сайт работает."
  exit 0
else
  echo "Итог: есть проблемы — см. ✗ выше."
  exit 1
fi
