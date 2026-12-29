# Working on CodeDuel

Live 1v1 programming duels: a Next.js web app, an Express and Socket.IO API, a judge that runs submissions in
containers, PostgreSQL and Redis. Start with [docs/status.md](docs/status.md) (state, decisions, traps), then
[ARCHITECTURE.md](ARCHITECTURE.md) (guarantees and why). What went into 2.2.0, with its measurements, is in
[docs/improvement-plan.md](docs/improvement-plan.md).

## Commands

```bash
npm run setup && npm run infra:up && npm run db:deploy && npm run db:seed && npm run judge:images  # first time
npm run dev                  # API :4000, judge, web :3000
npm run lint && npm run typecheck && npm test
npm run test:integration     # needs infra:up; uses its own codeduel_test databases, which it empties
npm run test:sandbox         # needs judge:images; measures time, so do not load the machine meanwhile
npm run test:browser         # needs npm run dev and a seeded database, in which it leaves test players
npm run e2e -- http://127.0.0.1:4000   # a full duel against a running, seeded stack
npm run <script> -w backend  # one workspace: backend, frontend, judge-worker, @codeduel/shared, ...
```

## Rules

**Correctness**
- Every duel transition goes through `packages/server-kit/src/duels.ts` under the room's row lock. Lock the room first,
  then the season, then the users in id order. PostgreSQL decides; no Redis lock is relied on for correctness.
- The first accepted solution *submitted* wins, not the first one judged.
- The problem is secret until the countdown ends. Opponents and spectators see counts during a duel, never code. Hidden
  test data reaches administrators only.
- One submission per sandbox container. A container is never reused for another person's program.
- Endpoints are registered with `api.add` and a Zod schema from `packages/shared`. Shared limits belong in `LIMITS`.
- Migrations only add to the schema, so a 2.1.0 database upgrades cleanly.

**Interface**
- Use the design tokens ([docs/design.md](docs/design.md)). All six themes must work.
- Nothing on screen is invented: no fake players, activity, reviews or numbers.

**Decided, do not reopen**
- The stack, the six themes, original problems only, hosting on a virtual machine.
- Everything under "Traps already found" in `docs/status.md`. It looks odd on purpose.

**Tests and commits**
- A bug fix comes with a test that failed before it. Never weaken, skip or special-case a test to make it pass.
- No fixed waits: wait for the condition (`until`, `next`, `leave`, `caughtUp` in `test/integration/harness.ts`).
- One logical commit per change, with the docs and the changelog's unreleased section in the same commit.
- Commits and pull requests carry the owner's name only, with no AI co-author line.
- Do not merge, tag, release or deploy. The owner does.

## Hard to find

- **Two processes end duels.** The API (clock, resignation, claim) and the judge (verdict) both call `settleDuel`.
- **`countdown` and `live` are one stored status, `ONGOING`.** `phaseOf` tells them apart by the clock.
- **A room with `solo` set has one player** and perhaps a recording in the second seat, whose id in every answer is `ghost`.
- **Rate limits** live in `backend/src/http/rateLimit.ts`. Integration tests start servers with `RATE_LIMIT_SCALE: 1000`;
  `limits.test.ts` uses 1.
- **The integration suite owns two databases and Redis indexes** (`test/integration/targets.ts`). Do not run it twice at once.
- **Seeding is slow** (minutes on Docker Desktop). To get a second seeded database, copy one:
  `createdb -T codeduel_seeded codeduel_other` inside the postgres container.
- **Environment:** one `.env` at the root serves every package; variables that are already set win over it.
- **The web server calls the API too** (`frontend/src/lib/server-api.ts`), signed out and from its own address.
- **The production session cookie is `Secure`,** so over plain HTTP sign-in only works on `localhost`.
