#!/usr/bin/env bash
# Dumps the production database to deploy/backups/ and keeps the newest KEEP files (default 14).
# deploy.sh runs it before every migration; install the nightly run with `./backup.sh --install`.
set -euo pipefail
cd "$(dirname "$0")"

if [[ "${1:-}" == --install ]]; then
  line="17 21 * * * $PWD/backup.sh >> $PWD/backups/backup.log 2>&1"
  mkdir -p backups
  { crontab -l 2>/dev/null | grep -vF "$PWD/backup.sh" || true; echo "$line"; } | crontab -
  echo "Nightly backup installed: $line"
  exit
fi

umask 077
mkdir -p backups
file="backups/$(date -u +%Y%m%dT%H%M%SZ).dump"
# Written under another name first, so an interrupted dump is never mistaken for a backup.
trap 'rm -f "$file.partial"' EXIT
docker compose --env-file .env exec -T postgres pg_dump -U codeduel -Fc codeduel > "$file.partial"
docker compose --env-file .env exec -T postgres pg_restore --list < "$file.partial" > /dev/null
mv "$file.partial" "$file"
ls -1t backups/*.dump | tail -n "+$((${KEEP:-14} + 1))" | xargs -r rm --
echo "$(date -u +%FT%TZ) deploy/$file $(du -h "$file" | cut -f1)"
