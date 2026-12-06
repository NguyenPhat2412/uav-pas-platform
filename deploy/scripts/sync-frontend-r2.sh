#!/usr/bin/env bash
set -euo pipefail

# Sync deduplicated static frontend assets (images/, models/, media/) to Cloudflare R2 (uavpas / cdn.uav.all1.vn).
# Usage:
#   bash deploy/scripts/sync-frontend-r2.sh [path/to/.env.production]

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="${1:-$ROOT_DIR/deploy/.env.production}"

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

: "${APP_STORAGE_ENDPOINT:?Missing APP_STORAGE_ENDPOINT (e.g. https://<account_id>.r2.cloudflarestorage.com)}"
: "${APP_STORAGE_BUCKET:?Missing APP_STORAGE_BUCKET (e.g. uavpas)}"
: "${APP_STORAGE_ACCESS_KEY:?Missing APP_STORAGE_ACCESS_KEY}"
: "${APP_STORAGE_SECRET_KEY:?Missing APP_STORAGE_SECRET_KEY}"

command -v aws >/dev/null 2>&1 || { echo "Error: aws CLI is required (brew install awscli / apt install awscli)." >&2; exit 1; }

STAGE_DIR="$(mktemp -d)"
trap 'rm -rf "$STAGE_DIR"' EXIT

mkdir -p "$STAGE_DIR/images" "$STAGE_DIR/models" "$STAGE_DIR/media"

for app in customer operations admin; do
  PUB="$ROOT_DIR/$app/public"
  [[ -d "$PUB/images" ]] && cp -Rn "$PUB/images/." "$STAGE_DIR/images/" || true
  [[ -d "$PUB/models" ]] && cp -Rn "$PUB/models/." "$STAGE_DIR/models/" || true
  for f in uav-pas-logo.svg og-default.png og-default.svg uav-pas-auth-background.webm; do
    [[ -f "$PUB/$f" && ! -f "$STAGE_DIR/media/$f" ]] && cp "$PUB/$f" "$STAGE_DIR/media/$f"
  done
done

FILE_COUNT="$(find "$STAGE_DIR" -type f | wc -l | tr -d ' ')"
echo "Syncing $FILE_COUNT unique frontend static files to s3://$APP_STORAGE_BUCKET/ ($APP_STORAGE_ENDPOINT)..."

AWS_ACCESS_KEY_ID="$APP_STORAGE_ACCESS_KEY" \
AWS_SECRET_ACCESS_KEY="$APP_STORAGE_SECRET_KEY" \
AWS_DEFAULT_REGION="auto" \
aws s3 sync "$STAGE_DIR" "s3://$APP_STORAGE_BUCKET/" \
  --endpoint-url "$APP_STORAGE_ENDPOINT" \
  --cache-control "public, max-age=31536000, immutable" \
  --no-progress

echo "Done. Assets are live at https://cdn.uav.all1.vn/{images,models,media}/..."
