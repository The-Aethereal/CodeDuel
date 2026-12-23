# syntax=docker/dockerfile:1.7
# One file, four images: `api`, `worker`, `web` and `migrate`. Build with --target.
ARG NODE_VERSION=24
FROM node:${NODE_VERSION}-bookworm-slim AS base
WORKDIR /app
# Prisma's engine links against OpenSSL.
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

# Only what `npm ci` reads, so source edits do not invalidate the dependency layers.
FROM base AS manifests
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/server-kit/package.json packages/server-kit/
COPY packages/database/package.json packages/database/
COPY packages/database/prisma/schema.prisma packages/database/prisma/
COPY packages/backend/package.json packages/backend/
COPY packages/judge-worker/package.json packages/judge-worker/
COPY packages/frontend/package.json packages/frontend/
COPY packages/frontend/scripts packages/frontend/scripts/

FROM manifests AS deps
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

FROM manifests AS server-deps
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --no-audit --no-fund \
      -w backend -w judge-worker -w @codeduel/server-kit -w @codeduel/shared -w @codeduel/database \
 # Needed to generate the Prisma client, which the line above has done, and by nothing at run time.
 && rm -rf node_modules/prisma node_modules/@prisma/engines node_modules/@prisma/fetch-engine node_modules/@prisma/config \
      node_modules/effect node_modules/fast-check node_modules/typescript node_modules/@types \
      node_modules/@prisma/client/runtime/*wasm*

FROM deps AS source
COPY . .

FROM source AS build-server
RUN npm run build -w backend && npm run build -w judge-worker

FROM source AS build-web
# Empty means "same origin", which is what the bundled reverse proxy provides.
ARG NEXT_PUBLIC_API_URL=""
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} NEXT_TELEMETRY_DISABLED=1
RUN npm run build -w frontend

FROM base AS server-runtime
ENV NODE_ENV=production
COPY --from=server-deps /app/node_modules node_modules
USER node

FROM server-runtime AS api
ENV OTEL_SERVICE_NAME=codeduel-api PORT=4000
COPY --from=build-server /app/packages/backend/package.json ./
COPY --from=build-server /app/packages/backend/dist dist
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=4s --start-period=20s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/health/ready').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "--import", "./dist/tracing.js", "dist/index.js"]

FROM server-runtime AS worker
ENV OTEL_SERVICE_NAME=codeduel-judge WORKER_METRICS_PORT=9091
COPY --from=build-server /app/packages/judge-worker/package.json ./
COPY --from=build-server /app/packages/judge-worker/dist dist
EXPOSE 9091
HEALTHCHECK --interval=10s --timeout=4s --start-period=20s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.WORKER_METRICS_PORT||9091)+'/health/ready').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "--import", "./dist/tracing.js", "dist/index.js"]

FROM node:${NODE_VERSION}-bookworm-slim AS web
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build-web --chown=node:node /app/packages/frontend/.next/standalone ./
COPY --from=build-web --chown=node:node /app/packages/frontend/.next/static packages/frontend/.next/static
COPY --from=build-web --chown=node:node /app/packages/frontend/public packages/frontend/public
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=4s --start-period=20s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/login').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "packages/frontend/server.js"]

# Runs migrations, and the seeder on request. The Prisma CLI and tsx come with the database package.
FROM manifests AS migrate
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund -w @codeduel/database && rm -rf node_modules/@types
COPY packages/database packages/database
# The seeder rates its demo duels with the same code as the API.
COPY packages/shared/src packages/shared/src
USER node
WORKDIR /app/packages/database
CMD ["npx", "prisma", "migrate", "deploy"]
