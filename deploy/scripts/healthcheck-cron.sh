#!/usr/bin/env bash
# Production healthcheck & disk-usage watchdog for cron (run every minute).
# Checks backend /actuator/health, root pages of customer/operations/admin portals,
# and VPS root disk usage (> 85%). Deduplicates alerts in /var/tmp so each incident
# alerts once and sends a recovery notice once healthy again.
#
# Never prints ALERT_WEBHOOK_URL to stdout or stderr.
set -euo pipefail

BACKEND_HEALTH_URL="${BACKEND_HEALTH_URL:-http://127.0.0.1:18080/actuator/health}"
CUSTOMER_URL="${CUSTOMER_URL:-http://127.0.0.1:13100/}"
OPERATIONS_URL="${OPERATIONS_URL:-http://127.0.0.1:13200/}"
ADMIN_URL="${ADMIN_URL:-http://127.0.0.1:13300/}"
DISK_MOUNT="${DISK_MOUNT:-/}"
DISK_THRESHOLD_PCT="${DISK_THRESHOLD_PCT:-85}"
HTTP_TIMEOUT_SEC="${HTTP_TIMEOUT_SEC:-5}"
STATE_DIR="${STATE_DIR:-/var/tmp/uav-pas-healthcheck}"
HOST_LABEL="${HOST_LABEL:-$(hostname -s 2>/dev/null || echo vps)}"
ALERT_WEBHOOK_URL="${ALERT_WEBHOOK_URL:-}"

mkdir -p "$STATE_DIR"
chmod 700 "$STATE_DIR" 2>/dev/null || true

json_escape() {
  local s="$1"
  s="${s//\\/\\\\}"
  s="${s//\"/\\\"}"
  s="${s//$'\n'/\\n}"
  s="${s//$'\r'/}"
  s="${s//$'\t'/ }"
  printf '%s' "$s"
}

send_webhook() {
  local message="$1"
  if [[ -z "$ALERT_WEBHOOK_URL" ]]; then
    echo "[healthcheck] ALERT_WEBHOOK_URL not configured; skipping webhook dispatch: $message" >&2
    return 0
  fi
  local payload
  payload="{\"text\":\"$(json_escape "$message")\"}"
  # Pass webhook URL via curl config on stdin so it never appears in logs or ps output.
  if ! curl --silent --show-error --fail --max-time 10 \
      -H "Content-Type: application/json" \
      -X POST \
      -d "$payload" \
      --config - >/dev/null 2>&1 <<EOF
url = "$ALERT_WEBHOOK_URL"
EOF
  then
    echo "[healthcheck] WARN: webhook delivery failed (URL redacted)" >&2
  fi
}

record_status() {
  local key="$1"
  local status="$2"   # OK | FAIL
  local detail="$3"
  local state_file="$STATE_DIR/${key}.state"
  local prev="OK"
  if [[ -f "$state_file" ]]; then
    prev="$(tr -d '[:space:]' < "$state_file" || echo OK)"
  fi

  local now
  now="$(date -u '+%Y-%m-%dT%H:%M:%SZ')"

  if [[ "$status" == "FAIL" ]]; then
    if [[ "$prev" != "FAIL" ]]; then
      printf 'FAIL\n' > "$state_file"
      send_webhook "[ALERT][${HOST_LABEL}] ${key} FAILED at ${now}: ${detail}"
    fi
    return 1
  else
    if [[ "$prev" == "FAIL" ]]; then
      printf 'OK\n' > "$state_file"
      send_webhook "[RESOLVED][${HOST_LABEL}] ${key} RECOVERED at ${now}: ${detail}"
    else
      printf 'OK\n' > "$state_file"
    fi
    return 0
  fi
}

check_backend() {
  local body
  if body="$(curl --silent --show-error --fail --max-time "$HTTP_TIMEOUT_SEC" "$BACKEND_HEALTH_URL" 2>&1)" \
     && [[ "$body" == *'"status":"UP"'* || "$body" == *'"status": "UP"'* ]]; then
    record_status "backend" "OK" "GET ${BACKEND_HEALTH_URL} returned UP"
  else
    record_status "backend" "FAIL" "GET ${BACKEND_HEALTH_URL} unhealthy or unreachable"
  fi
}

check_http_portal() {
  local key="$1"
  local url="$2"
  local code
  code="$(curl --silent --max-time "$HTTP_TIMEOUT_SEC" -o /dev/null -w '%{http_code}' "$url" || echo "000")"
  if [[ "$code" =~ ^2[0-9][0-9]$ ]]; then
    record_status "$key" "OK" "GET ${url} returned HTTP ${code}"
  else
    record_status "$key" "FAIL" "GET ${url} returned HTTP ${code}"
  fi
}

check_disk() {
  local used_pct
  used_pct="$(df -P "$DISK_MOUNT" | awk 'NR==2 {gsub(/%/, "", $5); print $5}')"
  if [[ ! "$used_pct" =~ ^[0-9]+$ ]]; then
    record_status "disk" "FAIL" "Unable to read disk usage for ${DISK_MOUNT}"
    return 1
  fi
  if (( used_pct > DISK_THRESHOLD_PCT )); then
    record_status "disk" "FAIL" "Disk usage on ${DISK_MOUNT} is ${used_pct}% (threshold ${DISK_THRESHOLD_PCT}%)"
  else
    record_status "disk" "OK" "Disk usage on ${DISK_MOUNT} is ${used_pct}% (threshold ${DISK_THRESHOLD_PCT}%)"
  fi
}

failures=0
check_backend || failures=$((failures + 1))
check_http_portal "customer" "$CUSTOMER_URL" || failures=$((failures + 1))
check_http_portal "operations" "$OPERATIONS_URL" || failures=$((failures + 1))
check_http_portal "admin" "$ADMIN_URL" || failures=$((failures + 1))
check_disk || failures=$((failures + 1))

if (( failures > 0 )); then
  exit 1
fi
