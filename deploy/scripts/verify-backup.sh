#!/usr/bin/env bash
# Read-only PostgreSQL backup restore verification drill for UAV PAS.
# Restores the newest backup file from BACKUP_DIR into a disposable postgres:16-alpine
# container, counts rows in users, missions, and flyway_schema_history, prints the summary,
# and removes the temporary container on exit. Never touches the production database.
#
# Usage:
#   BACKUP_DIR=/opt/uav-pas/backups ./deploy/scripts/verify-backup.sh

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/opt/uav-pas/backups}"
PG_IMAGE="${PG_IMAGE:-postgres:16-alpine}"
TEST_DB="uav_pas_verify_backup"
TEST_USER="uav_verify"
TEST_PASS="verify-$(date +%s)-$$"
CONTAINER_NAME="uav-pas-verify-backup-$$"

cleanup() {
    docker rm -f "$CONTAINER_NAME" >/dev/null 2>&1 || true
}
trap cleanup EXIT

if [[ ! -d "$BACKUP_DIR" ]]; then
    echo "[ERROR] Backup directory not found: $BACKUP_DIR" >&2
    exit 1
fi

LATEST_BACKUP="$(find "$BACKUP_DIR" -maxdepth 1 -type f \( -name '*.sql.gz' -o -name '*.sql' -o -name '*.dump' \) -print0 | xargs -0 ls -1t 2>/dev/null | head -n 1 || true)"
if [[ -z "$LATEST_BACKUP" ]]; then
    echo "[ERROR] No backup file (*.sql.gz, *.sql, *.dump) found in $BACKUP_DIR" >&2
    exit 1
fi

echo "[INFO] Verifying restore from: $LATEST_BACKUP (read-only; production DB untouched)"
docker run -d --rm \
    --name "$CONTAINER_NAME" \
    -e "POSTGRES_DB=$TEST_DB" \
    -e "POSTGRES_USER=$TEST_USER" \
    -e "POSTGRES_PASSWORD=$TEST_PASS" \
    "$PG_IMAGE" >/dev/null

READY=0
for _ in $(seq 1 30); do
    if docker exec "$CONTAINER_NAME" pg_isready -U "$TEST_USER" -d "$TEST_DB" >/dev/null 2>&1; then
        READY=1
        break
    fi
    sleep 1
done
if [[ "$READY" -ne 1 ]]; then
    echo "[ERROR] Temporary PostgreSQL container failed to become ready" >&2
    exit 1
fi

case "$LATEST_BACKUP" in
    *.sql.gz)
        gunzip -c "$LATEST_BACKUP" | docker exec -i "$CONTAINER_NAME" psql -v ON_ERROR_STOP=1 -U "$TEST_USER" -d "$TEST_DB" >/dev/null
        ;;
    *.sql)
        docker exec -i "$CONTAINER_NAME" psql -v ON_ERROR_STOP=1 -U "$TEST_USER" -d "$TEST_DB" < "$LATEST_BACKUP" >/dev/null
        ;;
    *.dump)
        docker exec -i "$CONTAINER_NAME" pg_restore --no-owner --role="$TEST_USER" -U "$TEST_USER" -d "$TEST_DB" < "$LATEST_BACKUP" >/dev/null
        ;;
esac

FAILED_MIGRATIONS="$(docker exec "$CONTAINER_NAME" psql -tAc "SELECT count(*) FROM flyway_schema_history WHERE success = false;" -U "$TEST_USER" -d "$TEST_DB")"
if [[ "${FAILED_MIGRATIONS:-1}" != "0" ]]; then
    echo "[ERROR] Restored backup contains failed Flyway migrations: $FAILED_MIGRATIONS" >&2
    exit 1
fi

USERS_COUNT="$(docker exec "$CONTAINER_NAME" psql -tAc "SELECT count(*) FROM users;" -U "$TEST_USER" -d "$TEST_DB")"
MISSIONS_COUNT="$(docker exec "$CONTAINER_NAME" psql -tAc "SELECT count(*) FROM missions;" -U "$TEST_USER" -d "$TEST_DB")"
MIGRATIONS_COUNT="$(docker exec "$CONTAINER_NAME" psql -tAc "SELECT count(*) FROM flyway_schema_history;" -U "$TEST_USER" -d "$TEST_DB")"

echo "[OK] Backup verified cleanly:"
echo "  file:                  $(basename "$LATEST_BACKUP")"
echo "  users:                 $USERS_COUNT"
echo "  missions:              $MISSIONS_COUNT"
echo "  flyway_schema_history: $MIGRATIONS_COUNT (failed: $FAILED_MIGRATIONS)"
