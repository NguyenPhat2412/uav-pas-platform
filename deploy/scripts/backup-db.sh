#!/usr/bin/env bash
# Dumps the uav-pas production database to /opt/uav-pas/backups/db and prunes old dumps.
# Runs from /etc/cron.d/uav-pas-backup; safe to run by hand at any time.
#   daily/  one dump per run, kept KEEP_DAILY_DAYS days
#   weekly/ the Sunday dump, kept KEEP_WEEKLY_DAYS days
# shortcut: dumps stay on this VPS only; add an off-site copy (R2) once a bucket and key exist.
set -euo pipefail
umask 077

COMPOSE_PROJECT=${COMPOSE_PROJECT:-uav-pas}
BACKUP_DIR=${BACKUP_DIR:-/opt/uav-pas/backups/db}
BACKUP_TAG=${BACKUP_TAG:-}
KEEP_DAILY_DAYS=${KEEP_DAILY_DAYS:-14}
KEEP_WEEKLY_DAYS=${KEEP_WEEKLY_DAYS:-56}
MIN_FREE_MB=${MIN_FREE_MB:-2048}

log() { echo "$(date '+%F %T') $*"; }

container=$(docker ps -q -f label=com.docker.compose.project="$COMPOSE_PROJECT" -f label=com.docker.compose.service=postgres)
[ -n "$container" ] || { log "ERROR postgres container for $COMPOSE_PROJECT is not running"; exit 1; }

mkdir -p "$BACKUP_DIR/daily" "$BACKUP_DIR/weekly"
free_mb=$(df -Pm "$BACKUP_DIR" | awk 'NR==2 {print $4}')
[ "$free_mb" -ge "$MIN_FREE_MB" ] || { log "ERROR only ${free_mb}MB free in $BACKUP_DIR"; exit 1; }

prefix="uav"
[ -n "$BACKUP_TAG" ] && prefix="uav-${BACKUP_TAG}"
name="${prefix}-$(date '+%Y%m%d-%H%M%S').dump"
partial="$BACKUP_DIR/daily/.$name.partial"
trap 'rm -f "$partial"' EXIT

# User and database come from the container's own environment, so no secret is written here.
docker exec "$container" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --compress=9 --no-owner' > "$partial"
docker exec -i "$container" pg_restore --list > /dev/null < "$partial" \
  || { log "ERROR dump $name is not readable by pg_restore"; exit 1; }
mv "$partial" "$BACKUP_DIR/daily/$name"
trap - EXIT

[ "$(date '+%u')" = 7 ] && cp "$BACKUP_DIR/daily/$name" "$BACKUP_DIR/weekly/$name"

find "$BACKUP_DIR/daily" -name 'uav-*.dump' -mtime +"$KEEP_DAILY_DAYS" -delete
find "$BACKUP_DIR/weekly" -name 'uav-*.dump' -mtime +"$KEEP_WEEKLY_DAYS" -delete

log "OK $name $(du -h "$BACKUP_DIR/daily/$name" | cut -f1)"
