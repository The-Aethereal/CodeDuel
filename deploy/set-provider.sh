#!/usr/bin/env bash
# Turns on a "Continue with ..." button: asks for the provider's client id and secret, stores them in
# deploy/.env and restarts the API.
#   ./set-provider.sh google|github|discord|gitlab
set -euo pipefail
cd "$(dirname "$0")"
case "${1:-}" in google | github | discord | gitlab) ;; *) echo "Usage: $0 google|github|discord|gitlab" >&2; exit 2 ;; esac
key=${1^^}
site=$(sed -n 's/^SITE_URL=//p' .env)
echo "Callback address to register: $site/api/auth/oauth/$1/callback"
read -rp "Client id: " id
read -rsp "Client secret (not shown while you type or paste): " secret; echo
id=${id//[[:space:]]/} secret=${secret//[[:space:]]/}
[[ $id =~ ^[A-Za-z0-9._-]+$ && $secret =~ ^[A-Za-z0-9._~-]+$ ]] || { echo "That does not look like an id and a secret. Nothing was changed." >&2; exit 1; }
umask 077
grep -vE "^${key}_CLIENT_(ID|SECRET)=" .env > .env.new
printf '%s_CLIENT_ID=%s\n%s_CLIENT_SECRET=%s\n' "$key" "$id" "$key" "$secret" >> .env.new
mv .env.new .env
docker compose --env-file .env up -d --wait api
echo "Done. The button is on $site/login now."
