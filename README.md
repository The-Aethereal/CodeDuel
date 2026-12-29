# CodeDuel

[![CI](https://github.com/The-Aethereal/CodeDuel/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/The-Aethereal/CodeDuel/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/The-Aethereal/CodeDuel)](https://github.com/The-Aethereal/CodeDuel/releases/latest)
[![Demo](https://img.shields.io/website?url=https%3A%2F%2F13-207-73-242.sslip.io%2Fhealth%2Flive&label=demo&up_message=online&down_message=offline)](https://13-207-73-242.sslip.io)

Two players, one problem, first accepted solution wins. CodeDuel is a competitive programming site built
around live 1v1 duels, with ranked matchmaking, a sandboxed judge for seven languages, and a replay of how
each player wrote their solution.

**[Quick start](#quick-start)** · **[Features](#features)** · **[Development](#development)** ·
**[Deployment](deploy/README.md)** · **[Architecture](ARCHITECTURE.md)** · **[Changelog](CHANGELOG.md)** · **[Project status](docs/status.md)** · **[Fair play](docs/fair-play.md)**

The [demo site](https://13-207-73-242.sslip.io) runs only while it is being shown to someone; the badge above says
whether it is up right now.

![A live duel: the problem on the left, the editor on the right, and both players' passed tests in a strip along the top](docs/images/duel.jpg)

| Home | Recap and replay |
| --- | --- |
| ![The home page](docs/images/home.jpg) | ![A finished duel: who passed how many tests when, and both solutions](docs/images/recap.jpg) |

Six themes, one product:

![The theme picker: six cards, each showing a duel's score in its own theme](docs/images/themes.jpg)

## Play offline

With Node.js 24, run `node scripts/build-sprint.mjs` from the repository root and open
`dist/CodeDuel-Bug-Sprint.html` in a browser. The file includes the entire Bug Sprint game.
It works before installing dependencies. Share the short code on the results screen to race a friend.

To check the puzzle bank, run `python3 scripts/check-sprint.py` with Node.js 24 and Python 3.10+.
This runs each built-in Python snippet and compares its examples with independent reference solutions.

## Quick start

You need Node.js 22.13 or newer and Docker.

```bash
git clone https://github.com/The-Aethereal/CodeDuel.git
cd CodeDuel
npm install
npm run setup          # writes .env with generated secrets
npm run infra:up       # PostgreSQL on 5433, Redis on 6380
npm run db:deploy      # applies the migrations
npm run db:seed        # 301 problems, an administrator and demo players
npm run judge:images   # builds the sandbox images; the first time takes several minutes
npm run dev            # API, judge and web app
```

Open <http://localhost:3000>. The administrator's email and password are `SEED_ADMIN_EMAIL` and
`SEED_ADMIN_PASSWORD` in `.env`. To try a duel on your own, sign in with a second account in a private
window.

For a solo warm-up, open <http://localhost:3000/sprint> or press `G` then `B`. **Bug Sprint** works
without signing in. Pick the input that breaks each Python function, then read the fix. Try the same
five rounds as a friend by sharing your results link. The daily set changes at your own midnight.

## Features

**Duels**
- Ranked and casual matchmaking, or a private lobby with a 6-character code
- A countdown synchronised to the server's clock; the problem stays hidden until it ends
- The opponent's progress test by test, never their code
- Reload or lose the connection and you are back where you were. A player who stays away for 90 seconds
  can be claimed against
- Spectators, rematches and a recap with both editors. Jump to a verdict and share the exact moment
- Nobody online? Race the recording of a real player, always marked as one, or the clock. Later, race yourself
- Report a player or an unclear problem and get an answer. A page on the site says how duels are kept fair and what
  cannot be seen; [docs/fair-play.md](docs/fair-play.md) lists the proof

**Bug Sprint**

- Five 30-second rounds or untimed practice, with keyboard controls and a review of every answer
- Accuracy wins first. Lower total time breaks ties and a miss costs the full 30 seconds
- Personal bests stay on the device. Challenge links contain a seed and five unverified times.
  Sprint scores never enter the competitive ladder

**Rating**
- Glicko-2, so a rating comes with its uncertainty, which grows while a player is away
- Quarterly seasons with a soft reset, a leaderboard, rating history and achievements
- At most three rated duels a day between the same two players, so ratings cannot be traded

**Solving**
- 301 original problems (119 easy, 122 medium, 60 hard), each with an editorial. `npm run problems:verify -w
  @codeduel/database` checks that two independent solutions agree on every test
- Sign in with Google, GitHub, Discord or GitLab, or with a password
- Monaco editor with split panes, saved drafts and keyboard shortcuts; press `?` to see them all
- Run the samples or your own input, and see a diff when a sample fails
- Stress testing: give it a generator and a brute force, and it looks for an input that breaks your solution
- C++, Python, Java, JavaScript, TypeScript, Go and Rust
- A daily problem at your level, editorials, and a profile that shows how much of each tag you have solved
- First steps for new players, from an easy problem to racing your own recording the next day

**Looking the way you like**
- Six themes with their own type, material and motion, from a graphite instrument to a page from a fencing
  manual. Press `t` to choose. [docs/design.md](docs/design.md) explains how they work and how to add one

**Running a site**
- Problem editor, bulk test import, custom checkers and rejudging
- Queue controls, worker status and user management
- Reports from players, and integrity signals from duels (large pastes, leaving the tab) that tell a person
  which replay to watch first. They never penalise anyone by themselves
- How many new players take each first step and come back, counted from your own database
- Prometheus metrics, alert rules, a Grafana dashboard and OpenTelemetry traces from request to verdict

## How it fits together

```mermaid
flowchart LR
  Browser <-->|HTTP and WebSocket| API
  Browser -->|pages| Web[Web app]
  API --> PG[(PostgreSQL)]
  API <-->|queues, events| Redis[(Redis)]
  Redis <--> Judge[Judge worker]
  Judge --> PG
  Judge -->|one container per program| Sandbox[Sandboxes]
```

| Package | What it is |
|---|---|
| `packages/frontend` | Next.js web app |
| `packages/backend` | Express API, Socket.IO, matchmaking, duel clock |
| `packages/judge-worker` | Takes submissions off the queue and runs them in sandboxes |
| `packages/server-kit` | What the API and judge share: duel rules, seasons, logging, metrics |
| `packages/shared` | The contract: request schemas, event types, languages, rating maths |
| `packages/database` | Prisma schema, migrations and starter problems |

[ARCHITECTURE.md](ARCHITECTURE.md) explains how duels stay fair, how the sandbox works and why things are
built the way they are.

## Development

| Command | What it does |
|---|---|
| `npm run dev` | API on 4000, judge, web app on 3000 |
| `npm run lint`, `npm run typecheck`, `npm test` | Static checks and unit tests; no services needed |
| `npm run test:integration` | API tests against real PostgreSQL and Redis (`infra:up` first) |
| `npm run test:browser` | Uses the running, seeded site in real browsers: duels, first steps, practice, phones. Once: `npx playwright install chromium` |
| `npm run test:sandbox` | Runs hostile and ordinary programs in real sandboxes (`judge:images` first) |
| `npm run e2e` | Plays a ranked duel against the running stack and judges a random sample of the reference solutions |
| `npm run db:migrate` | Creates a migration after a schema change |

The API documents itself at <http://localhost:4000/api/docs>. All settings are described in
[.env.example](.env.example).

To add a language, add an entry to `packages/shared/src/languages.ts`, a runner in
`packages/judge-worker/src/languages/runners.ts` and a stage in `packages/judge-worker/docker/Dockerfile`.
The API and the editor pick it up from the first.

## Deployment

One script sets up the whole site on a Linux host with Docker, HTTPS included:

```bash
SITE_ADDRESS=duel.example.com ./deploy/deploy.sh --seed
```

[deploy/README.md](deploy/README.md) covers updates, backups, rollback, monitoring, upgrading from version 1
and hardening the judge.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) covers the workflow and how to add a problem. Report security problems
privately, as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE), problems included. The typefaces in `packages/frontend/public/fonts` are under the SIL Open Font License;
their authors are listed [beside them](packages/frontend/public/fonts/LICENSE.txt).
