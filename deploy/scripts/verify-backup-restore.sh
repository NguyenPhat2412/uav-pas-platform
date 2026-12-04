#!/usr/bin/env bash
# Automated PostgreSQL 16 backup restore verification drill for UAV PAS.
# Spins up an ephemeral postgres:16-alpine container, restores the latest dump from BACKUP_DIR,
# verifies Flyway schema integrity & core table readability, removes the temp container,
# and records LAST_RESTORE_VERIFIED in BACKUP_DIR.
#
# Usage:
#   BACKUP_DIR=/opt/uav-pas/backups ./deploy/scripts/verify-backup-restore.sh

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/opt/uav-pas/backups}"
PG_IMAGE="${PG_IMAGE:-postgres:16-alpine}"
TEST_DB="uav_pas_restore_drill"
TEST_USER="uav_drill"
TEST_PASS="drill-$(date +%s)"
CONTAINER_NAME="uav-pas-restore-drill-$$"

cleanup() {
    docker rm -f "$CONTAINER_NAME" >/dev/null 2>&1 || true
}
trap cleanup EXIT

if [[ ! -d "$BACKUP_DIR" ]]; then
    echo "[ERROR] Backup directory not found: $BACKUP_DIR" >&2
    exit 1
fi

LATEST_BACKUP="$(find "$BACKUP_DIR" -maxdepth 3 -type f \( -name '*.dump' -o -name '*.sql.gz' -o -name '*.sql' \) -print0 | xargs -0 ls -1t 2>/dev/null | head -n 1 || true)"
if [[ -z "$LATEST_BACKUP" ]]; then
    echo "[ERROR] No PostgreSQL backup file (*.sql.gz, *.sql, *.dump) found in $BACKUP_DIR" >&2
    exit 1
fi

echo "[INFO] Verifying restore from: $LATEST_BACKUP"
docker run -d --rm \
    --name "$CONTAINER_NAME" \
    -e "POSTGRES_DB=$TEST_DB" \
    -e "POSTGRES_USER=$TEST_USER" \
    -e "POSTGRES_PASSWORD=$TEST_PASS" \
    "$PG_IMAGE" >/dev/null

for _ in $(seq 1 30); do
    if docker exec "$CONTAINER_NAME" pg_isready -U "$TEST_USER" -d "$TEST_DB" >/dev/null 2>&1; then
        break
    fi
    sleep 1
done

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
    echo "[ERROR] Restored database has failed Flyway migrations: $FAILED_MIGRATIONS" >&2
    exit 1
fi

COUNTS="$(docker exec "$CONTAINER_NAME" psql -tAc "SELECT (SELECT count(*) FROM users) || ',' || (SELECT count(*) FROM missions) || ',' || (SELECT count(*) FROM invoices);" -U "$TEST_USER" -d "$TEST_DB")"
echo "[OK] Restore verified cleanly (users,missions,invoices = $COUNTS)"

if [[ -w "$BACKUP_DIR" ]]; then
    printf '%s %s counts=%s\n' "$(date -u +"%Y-%m-%dT%H:%M:%SZ")" "$(basename "$LATEST_BACKUP")" "$COUNTS" > "$BACKUP_DIR/LAST_RESTORE_VERIFIED"
fi
