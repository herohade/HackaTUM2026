#!/usr/bin/env bash
# Nightly backup of the backend's data (SQLite database + photos) into
# ~/backups, keeping the last 14. Stops the backend for a few seconds so the
# database is copied in a consistent state.
#
# Cron (crontab -e), every night at 04:00:
#   0 4 * * * $HOME/meetball/backup.sh >> $HOME/backups/backup.log 2>&1
set -euo pipefail

cd "$(dirname "$0")"
dest="$HOME/backups"
keep=14
volume="$(docker compose config --format json | python3 -c 'import json,sys; c=json.load(sys.stdin); print(c["volumes"]["server-data"]["name"])')"
file="$dest/server-data-$(date +%F-%H%M).tgz"

mkdir -p "$dest"
docker compose stop server
trap 'docker compose start server' EXIT
docker run --rm -v "$volume":/data:ro -v "$dest":/backup alpine \
  tar czf "/backup/$(basename "$file")" -C /data .
docker compose start server
trap - EXIT

# Keep the newest $keep backups.
ls -1t "$dest"/server-data-*.tgz | tail -n +$((keep + 1)) | xargs -r rm --
echo "$(date -Is) backup ok: $file ($(du -h "$file" | cut -f1))"
