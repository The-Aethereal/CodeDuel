# Deploying CodeDuel

Everything runs on one Linux host with Docker: a reverse proxy with automatic HTTPS, the web app, the
API, the judge, PostgreSQL and Redis.

The judge starts containers, so it needs a machine where it can reach a Docker engine. A VPS works.
Platforms that only run your container (Vercel, Render, Fly machines without Docker) can host the web
app or API but not the judge.

## First deployment

You need a host with 2 or more CPU cores, 4 GB of RAM (8 GB if you build images on it) and 30 GB of disk,
Docker Engine 25 or newer with Compose, ports 80 and 443 open, and a DNS record pointing at it.

```bash
git clone https://github.com/The-Aethereal/CodeDuel.git
cd CodeDuel
SITE_ADDRESS=duel.example.com ./deploy/deploy.sh --seed
```

The script generates secrets into `deploy/.env`, builds the images, runs the migrations, creates the
administrator and the starter problems, starts everything and waits for the health checks. The
administrator's password is in `deploy/.env`; change it after signing in.

To try the production stack on your own computer:

```bash
SITE_ADDRESS=:80 SITE_URL=http://localhost ./deploy/deploy.sh --seed
```

Browsers accept the session cookie over plain HTTP only on `localhost`, so any other name needs HTTPS.

## Updating and rolling back

```bash
git pull && ./deploy/deploy.sh
```

Each run backs up the database to `deploy/backups/` before migrating. `./deploy/backup.sh --install` adds a
nightly backup as well; the newest 14 are kept. The API and
judge finish the work they have in hand before stopping; players reconnect and recover on their own.

To roll back the code, check out the previous release and run the script again. Migrations only add to the database,
so an older release runs on a newer one, and nothing that players did since is lost. This is the way back from a bad
release.

To bring the data back as well, restore a backup and deploy again:

```bash
./deploy/restore.sh deploy/backups/<file>.dump && ./deploy/deploy.sh
```

Everything after that backup is gone from the site, and accounts deleted since then are back: find them with
`docker compose logs api | grep 'account deleted by its owner'` before you restore, and delete them again. The replaced database is kept under another name until you remove it.
Do not use `pg_restore --clean` on the running database: it leaves newer tables behind and the next deployment fails.

Copy backups off the host. A disk failure takes both the database and `deploy/backups/` with it.

## Without a domain

`SITE_ADDRESS` can be a free name such as `203-0-113-7.sslip.io`, which points at the address it contains.
`./deploy/follow-address.sh --install` keeps the two in step on AWS when the server comes back with a new
address. Give it a fixed one (an Elastic IP) if links have to survive that.

## Mail and contact

"Forgot your password?" appears once `SMTP_URL` and `MAIL_FROM` are set in `deploy/.env`. Any provider with SMTP works,
for example `SMTP_URL='smtp://user:password@smtp.example.com:587'` and `MAIL_FROM='CodeDuel <duel@example.com>'`. Keep
the quotes: `deploy.sh` reads this file as shell. Write special characters in the password URL-encoded, and set up SPF and DKIM for the sender's domain or the mails end up as
spam. `CONTACT_EMAIL` is shown in the footer and on the page about stored data; without it they point to the project's
issues on GitHub. Run `docker compose --env-file .env up -d --wait api` in `deploy/` after a change.

## Sign-in providers

Register an application with each provider you want and give it the callback address below. Then run
`./deploy/set-provider.sh google` (or another name) on the server; it asks for the id and the secret.

| Provider | Register at | Callback address |
| --- | --- | --- |
| Google | console.cloud.google.com, APIs & Services, Credentials, OAuth client ID, Web application | `<SITE_URL>/api/auth/oauth/google/callback` |
| GitHub | github.com/settings/developers, New OAuth App | `<SITE_URL>/api/auth/oauth/github/callback` |
| Discord | discord.com/developers/applications, OAuth2 | `<SITE_URL>/api/auth/oauth/discord/callback` |
| GitLab | gitlab.com/-/user_settings/applications, scopes `openid email profile` | `<SITE_URL>/api/auth/oauth/gitlab/callback` |

Providers accept only the registered address, so set this up once the site has its final name.

## Published images

Pushing a tag such as `v2.0.0` publishes every image to GitHub's registry. To use them, set the four
`IMAGE_*` lines at the end of `deploy/.env` and run `./deploy/deploy.sh --pull`. The host then needs no
build tools and 4 GB of RAM is enough.

## Making a release

1. Add a section for the version to [CHANGELOG.md](../CHANGELOG.md), set the version in the places that
   `docs/status.md` lists and merge to `main`.
2. `git tag v2.2.0 && git push origin v2.2.0`. GitHub builds the images and publishes a release whose notes
   are that section.
3. On the server, straight away: `git fetch --tags && git checkout v2.2.0 && ./deploy/deploy.sh`.

Once the release is out, GitHub waits up to ten minutes for the site to report the new version at
`/health/ready` and then records a production deployment. If the site is switched off it records nothing;
run the **Deployment** workflow with that version after you have deployed.

## Upgrading a version 1 database

Version 1 was set up with `prisma db push` and has no migration history. Mark the baseline as applied
once, then deploy as usual. Ratings, submissions and duels are kept.

```bash
# in deploy/, once the old data is in the stack's own PostgreSQL
docker compose --env-file .env run --rm migrate npx prisma migrate resolve --applied 20261224000000_init

# or in packages/database, for a database you can reach directly
DATABASE_URL=... npx prisma migrate resolve --applied 20261224000000_init
```

Everyone has to sign in again.

## Monitoring

`./deploy/deploy.sh --observability` also starts Prometheus, Grafana and Jaeger. They listen on loopback
only; open a tunnel with `ssh -L 3001:localhost:3001 -L 16686:localhost:16686 host`. For traces, set
`OTEL_EXPORTER_OTLP_ENDPOINT=http://jaeger:4318` in `deploy/.env`.

## Hardening the judge

Submitted code runs without network, capabilities or a writable root filesystem, under a seccomp profile
and tight resource limits. Two further steps are worth taking for a public site:

- **gVisor.** Install `runsc`, register it as a Docker runtime and set `JUDGE_RUNTIME=runsc`. A kernel
  exploit then has to get through gVisor first.
- **Separate judge host.** The judge can create containers, which is equivalent to root on the machine it
  runs on. The socket proxy narrows what it can ask Docker for but does not change that. Run the `worker`
  service on a second machine that holds nothing else, connected to PostgreSQL and Redis over a private
  network. Workers are stateless: start as many as you need, they share the queue.

## Scaling

The API is stateless too: Socket.IO, presence, matchmaking and rate limits all go through Redis, so
`docker compose up -d --scale api=3` works behind the bundled proxy.
