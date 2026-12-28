#!/usr/bin/env bash
# Puts a backup back. The current database is renamed, not deleted, so a wrong file can be undone.
#   ./restore.sh backups/20261224T143000Z.dump
#
# The backup is loaded into a new, empty database that then takes the old one's place. Restoring over
# the running one with `pg_restore --clean` leaves tables from newer releases behind, and the next
# deployment then fails because they already exist.
set -Eeuo pipefail # E: the trap below also has to work inside the functions
file=$(realpath "${1:?Usage: $0 backups/<file>.dump}")
cd "$(dirname "$0")"
dc() { docker compose --env-file .env "$@"; }
sql() { dc exec -T postgres psql -U codeduel -d postgres -v ON_ERROR_STOP=1 -qAtc "$1"; }

dc exec -T postgres pg_restore --list < "$file" > /dev/null || { echo "$file is not a readable backup. Nothing was changed." >&2; exit 1; }
echo "Loading $(basename "$file") next to the running database"
sql 'DROP DATABASE IF EXISTS codeduel_restoring'
sql 'CREATE DATABASE codeduel_restoring OWNER codeduel'
dc exec -T postgres pg_restore -U codeduel -d codeduel_restoring --no-owner --exit-on-error < "$file"

old=codeduel_before_$(date -u +%Y%m%dt%H%M%Sz)
echo "Stopping the API and the judge, and switching over"
trap 'echo "The switch failed. The database is as it was; starting the API and the judge again." >&2; dc start api worker' ERR
dc stop api worker
sql "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ('codeduel', 'codeduel_restoring')" > /dev/null
# Both or neither: one command string is one transaction.
sql "ALTER DATABASE codeduel RENAME TO $old; ALTER DATABASE codeduel_restoring RENAME TO codeduel"
trap - ERR

cat <<DONE
Restored. Now run ./deploy.sh from the release you want: it brings the database up to that release and
starts everything again.
The previous database is kept as $old. Once you are sure, remove it with:
  docker compose --env-file .env exec -T postgres dropdb -U codeduel $old
DONE
