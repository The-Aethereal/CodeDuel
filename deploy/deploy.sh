#!/usr/bin/env bash
# Builds (or pulls), migrates and starts the production stack, then checks that it answers.
#   ./deploy.sh            deploy the current checkout
#   ./deploy.sh --seed     also create the administrator and the starter problems
#   ./deploy.sh --pull     use published images (IMAGE_PREFIX/IMAGE_TAG) instead of building
#   ./deploy.sh --observability   also start Prometheus, Grafana and Jaeger
set -euo pipefail
cd "$(dirname "$0")"

seed=0 pull=0 profiles=()
for arg in "$@"; do
  case "$arg" in
    --seed) seed=1 ;;
    --pull) pull=1 ;;
    --observability) profiles=(--profile observability) ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
secret() { openssl rand -hex "$1"; }

if [[ ! -f .env ]]; then
  : "${SITE_ADDRESS:?First run: pass SITE_ADDRESS, for example SITE_ADDRESS=duel.example.com ./deploy.sh --seed}"
  site_url=${SITE_URL:-https://$SITE_ADDRESS}
  host=${site_url#*://}; host=${host%%[:/]*}
  umask 077
  sed -e "s|^SITE_ADDRESS=.*|SITE_ADDRESS=$SITE_ADDRESS|" -e "s|^SITE_URL=.*|SITE_URL=$site_url|" \
      -e "s|^SEED_ADMIN_EMAIL=.*|SEED_ADMIN_EMAIL=${SEED_ADMIN_EMAIL:-admin@$host}|" \
      -e "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(secret 24)|" -e "s|^REDIS_PASSWORD=.*|REDIS_PASSWORD=$(secret 24)|" \
      -e "s|^JWT_SECRET=.*|JWT_SECRET=$(secret 48)|" -e "s|^METRICS_TOKEN=.*|METRICS_TOKEN=$(secret 24)|" \
      -e "s|^GRAFANA_PASSWORD=.*|GRAFANA_PASSWORD=$(secret 12)|" -e "s|^SEED_ADMIN_PASSWORD=.*|SEED_ADMIN_PASSWORD=$(secret 12)|" \
      .env.example > .env
  # Remembered, or the next run without them would publish the site on ports 80 and 443.
  for name in HTTP_PORT HTTPS_PORT; do
    if [[ -n "${!name:-}" ]]; then echo "$name=${!name}" >> .env; fi
  done
  say "Created deploy/.env with generated secrets. Keep a copy somewhere safe."
fi

set -a; source .env; set +a

# The site reports this at /health/ready, so anyone can tell which release is running.
if (( pull )); then export APP_VERSION=${IMAGE_TAG:-latest}
else export APP_VERSION=$(git describe --tags --always 2>/dev/null || echo unknown); fi

dc() { docker compose --env-file .env "${profiles[@]}" "$@"; }

if (( pull )); then
  say "Pulling images"
  dc pull --quiet
  for image in cpp python java node go rust native; do
    docker pull --quiet "${JUDGE_IMAGE_PREFIX:?set JUDGE_IMAGE_PREFIX}/judge-$image:${JUDGE_IMAGE_TAG:-latest}"
  done
else
  say "Building images"
  dc build
  docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v "$(cd .. && pwd)/packages/judge-worker/docker:/docker:ro" \
    -e JUDGE_IMAGE_PREFIX -e JUDGE_IMAGE_TAG -w /docker docker:cli sh -c 'apk add -q nodejs && node build-images.mjs'
fi

say "Starting databases"
dc up -d --wait postgres redis

if dc exec -T postgres psql -U codeduel -d codeduel -Atc "select to_regclass('\"User\"')" | grep -q User; then
  say "Backing up the database"
  ./backup.sh
fi

say "Migrating"
dc run --rm migrate
if (( seed )); then dc run --rm migrate npx tsx prisma/seed.ts --no-demo; fi

say "Starting services"
dc up -d --wait --remove-orphans

say "Checking"
dc exec -T proxy wget -qO- --header 'Host: localhost' http://api:4000/health/ready && echo
dc ps --format 'table {{.Service}}\t{{.Status}}'
say "Done: $(grep '^SITE_URL=' .env | cut -d= -f2-)"
