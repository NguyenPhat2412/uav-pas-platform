#!/usr/bin/env bash
# Dumps the uav-pas production PostgreSQL database, verifies it, uploads off-site to Google Drive
# via rclone, keeps only the KEEP_LOCAL_COPIES (default: 3) newest local dumps on the VPS,
# and records LAST_SUCCESS for Admin Infrastructure health monitoring.
#
# Runs from /etc/cron.d/uav-pas-backup; safe to run manually at any time.
#   Local (VPS):    $BACKUP_ROOT/db/daily/uav-*.dump  (only 3 newest copies kept)
#   Google Drive:   $OFFSITE_REMOTE/daily/  (kept KEEP_REMOTE_DAILY_DAYS, default 30d)
#                   $OFFSITE_REMOTE/weekly/ (Sunday snapshot, kept KEEP_REMOTE_WEEKLY_DAYS, default 180d)
set -euo pipefail
umask 077

COMPOSE_PROJECT=${COMPOSE_PROJECT:-uav-pas}
BACKUP_ROOT=${BACKUP_ROOT:-/opt/uav-pas/backups}
BACKUP_DIR=${BACKUP_DIR:-$BACKUP_ROOT/db}
BACKUP_TAG=${BACKUP_TAG:-}
KEEP_LOCAL_COPIES=${KEEP_LOCAL_COPIES:-3}
OFFSITE_REMOTE=${OFFSITE_REMOTE:-gdrivebackup:uav-pas-backups/db}
KEEP_REMOTE_DAILY_DAYS=${KEEP_REMOTE_DAILY_DAYS:-30}
KEEP_REMOTE_WEEKLY_DAYS=${KEEP_REMOTE_WEEKLY_DAYS:-180}
ALLOW_LOCAL_ONLY=${ALLOW_LOCAL_ONLY:-false}
MIN_FREE_MB=${MIN_FREE_MB:-2048}

log() { echo "$(date '+%F %T') $*"; }

container=$(docker ps -q -f label=com.docker.compose.project="$COMPOSE_PROJECT" -f label=com.docker.compose.service=postgres)
[ -n "$container" ] || { log "ERROR postgres container for $COMPOSE_PROJECT is not running"; exit 1; }

mkdir -p "$BACKUP_ROOT" "$BACKUP_DIR/daily"
# Directories are traversable/listable (755) so non-root backend user can stat dumps and read LAST_SUCCESS,
# while umask 077 keeps the .dump payloads 600 (root-only readable).
chmod 755 "$BACKUP_ROOT" "$BACKUP_DIR" "$BACKUP_DIR/daily"

free_mb=$(df -Pm "$BACKUP_DIR" | awk 'NR==2 {print $4}')
[ "$free_mb" -ge "$MIN_FREE_MB" ] || { log "ERROR only ${free_mb}MB free in $BACKUP_DIR"; exit 1; }

prefix="uav"
[ -n "$BACKUP_TAG" ] && prefix="uav-${BACKUP_TAG}"
name="${prefix}-$(date -u '+%Y%m%d-%H%M%S').dump"
partial="$BACKUP_DIR/daily/.$name.partial"
final="$BACKUP_DIR/daily/$name"
trap 'rm -f "$partial"' EXIT

# User and database come from the container's own environment, so no secret is written here.
docker exec "$container" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --compress=9 --no-owner' > "$partial"
docker exec -i "$container" pg_restore --list > /dev/null < "$partial" \
  || { log "ERROR dump $name is not readable by pg_restore"; exit 1; }
mv "$partial" "$final"
trap - EXIT

# Push off-site to Google Drive BEFORE pruning local VPS copies so a failed upload never causes data loss.
if [ "$ALLOW_LOCAL_ONLY" != "true" ]; then
  command -v rclone >/dev/null 2>&1 || { log "ERROR rclone is not installed (set ALLOW_LOCAL_ONLY=true only for temporary local tests)"; exit 1; }
  rclone copy "$final" "$OFFSITE_REMOTE/daily/" --retries 3 --low-level-retries 5
  if [ "$(date -u '+%u')" = "7" ]; then
    rclone copy "$final" "$OFFSITE_REMOTE/weekly/" --retries 3 --low-level-retries 5
  fi
  # Prune old off-site dumps strictly inside the dedicated daily/ and weekly/ folders.
  rclone delete --min-age "${KEEP_REMOTE_DAILY_DAYS}d" "$OFFSITE_REMOTE/daily/" --include "uav-*.dump" || true
  rclone delete --min-age "${KEEP_REMOTE_WEEKLY_DAYS}d" "$OFFSITE_REMOTE/weekly/" --include "uav-*.dump" || true
  log "OFFSITE OK $name -> $OFFSITE_REMOTE/daily/"
else
  log "WARN ALLOW_LOCAL_ONLY=true: skipping Google Drive upload for $name"
fi

# Keep strictly the KEEP_LOCAL_COPIES (default: 3) newest local dumps on the VPS.
# Weekly copies live off-site on Google Drive; remove legacy local weekly duplicates if present.
if [ -d "$BACKUP_DIR/weekly" ]; then
  find "$BACKUP_DIR/weekly" -maxdepth 1 -type f -name 'uav-*.dump' -delete
fi

count=0
while IFS= read -r dump_file; do
  [ -n "$dump_file" ] || continue
  count=$((count + 1))
  if [ "$count" -gt "$KEEP_LOCAL_COPIES" ]; then
    rm -f "$dump_file"
  fi
done < <(ls -1t "$BACKUP_DIR/daily"/uav-*.dump 2>/dev/null || true)

# Record freshness marker at $BACKUP_ROOT/LAST_SUCCESS for Admin Infrastructure health checks.
tmp_marker="$BACKUP_ROOT/.LAST_SUCCESS.tmp"
date -u '+%Y-%m-%dT%H:%M:%SZ' > "$tmp_marker"
chmod 644 "$tmp_marker"
mv "$tmp_marker" "$BACKUP_ROOT/LAST_SUCCESS"

log "OK $name ($(du -h "$final" | cut -f1), local copies kept: $((count > KEEP_LOCAL_COPIES ? KEEP_LOCAL_COPIES : count)))"
