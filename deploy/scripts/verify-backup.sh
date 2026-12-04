#!/usr/bin/env bash
# Wrapper delegating to verify-backup-restore.sh so there is a single restore-drill implementation.
set -euo pipefail
exec "$(cd "$(dirname "$0")" && pwd)/verify-backup-restore.sh" "$@"
