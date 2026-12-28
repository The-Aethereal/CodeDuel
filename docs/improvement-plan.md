# Improvement plan: ready for 1,000 users

Six pull requests in order of launch risk, so that a release is possible after any of them. This file and the git log
are enough to continue the work. Tick items as they land, and note anything blocked under its heading.

**Baseline, 28 December 2026, `4ae9fa2`, Windows 11 with Docker Desktop, 20 threads, Node 22.12.** Lint, types, unit,
integration (45 s), sandbox (90 s), production build and `npm run e2e` pass. `scripts/build-sprint.mjs` fails on Node
22.12, which `package.json` allows: it needs 22.13. `scripts/check-sprint.py` was not run here (no Python); CI runs it.

| PR | Branch | State |
|---|---|---|
| 1. Launch blockers | `fix/launch-blockers` | in review: [#19](https://github.com/The-Aethereal/CodeDuel/pull/19), CI green |
| 2. Performance | `perf/launch-load`, from `fix/launch-blockers` | in progress, pushed, no pull request yet |
| 3. Ghost duels | `feat/ghost-duels` | not started |
| 4. First impression and coming back | `feat/first-visit` | not started |
| 5. Competitors' complaints | `feat/fair-play` | not started |
| 6. Tests | `test/browser-suite` | not started |

## PR 1. Launch blockers

**Rate limits.** Count against the narrowest identity there is, and use the address only as a ceiling on abuse.

| Limit | 2.1.0 | New |
|---|---|---|
| Any request | 300/min per user, or per address signed out | Same per user; 3,000/min per address |
| Sign-up | 10 attempts/h per address | 500 accounts *created*/h and 1,500/day per address; failures are not counted there |
| Login, one account | 10 attempts/5 min per address and account | 10 *failures*/5 min per address and account |
| Login, all accounts | 50 attempts/5 min per address | 200 *failures*/15 min per address, 600 attempts/5 min to bound hashing |
| Refresh | 60/min per address | 60/min per session; unknown cookies 300/min per address |
| Provider sign-in | 30/5 min per address | 600/5 min per address |

A hit is taken before the work and given back if the outcome does not count, so parallel requests cannot slip past.
`RATE_LIMIT_SCALE` is passed on by `deploy/docker-compose.yml`.
Files: `http/rateLimit.ts`, `lib/redis.ts`, `modules/auth.ts`, `modules/oauth.ts`, `deploy/`.

**Reading a solution mid-duel.** One function in `modules/duelAccess.ts` decides for editorials, recaps and replays. The
recap stays readable but withholds the code and says so (`code_locked`); the replay answers `LOCKED`.

**Claiming a win.** While the absent player has a submission in flight, a claim answers 409 and says why. After five
minutes (`LIMITS.claimVerdictWaitMs`) the claim goes through, so a stuck judge cannot hold it.

**Season change.** `finish()` books a result in the season that is active when the duel ends. It holds a share lock on
that season's row; the rollover takes the exclusive lock, so it waits for running transactions and later ones see the
new season. The reset locks users in id order, like everything else.

**Accounts.** Password reset by email (off until SMTP is set), account deletion, a page on what is stored, and a way to
contact the owner (`CONTACT_EMAIL`, hidden until set).

**Proof.** A failing integration test per bug first; then the hunt, recorded in `docs/bug-hunt.md`.

- [x] Rate limits, and `RATE_LIMIT_SCALE` in production
- [x] Code of older duels locked during a duel
- [x] Claims wait for verdicts, with a bound
- [x] Closed seasons stay final; no lost rating or deadlock in the reset
- [x] Bug hunt over every area, plus backup restore and rollback
- [x] Password reset, account deletion, privacy page, contact
- [x] Reviewed by a fresh subagent, screens checked at 1440 and 390 px, pull request open

## PR 2. Performance

**Approach.** Write the load script first and record "before". A small in-process cache for public reads with a few
seconds of life and one shared load per key, so an expiry causes one query. Nothing that depends on the caller goes in:
the leaderboard's `me` becomes its own query. A finished duel drops its players' profiles. Runs get the priorities
submissions have, with duels first. Then the judge: prestarted single-use containers and concurrency, only where
measurement supports them. Queue position is shown while waiting.
Files: `backend/src/lib/readCache.ts` (new), `modules/{users,problems,leaderboard,duels,runs}.ts`, `jobs/queues.ts`,
`judge-worker/src/{index,judge,sandbox}`, `scripts/load.mjs` (new).
**Proof.** `scripts/load.mjs` before and after on the same machine; `EXPLAIN` on 1,000 users, 50,000 submissions, 5,000 duels.

- [x] Load script and "before" numbers: `scripts/load.mjs`, `scripts/load-data.sql`
- [x] Public read cache, invalidation, stampede test
- [x] Run priorities and place in the queue (the place on screen has not been looked at in a browser yet)
- [x] Passwords hashed off the main thread; a quarter CPU share for sandboxes; one compile container kept ready
- [ ] Judge concurrency: 2 against 3 on two cores, now that sandboxes yield to the site
- [ ] What the prestarted container saves on a single submission. Remove it if that is not measurable
- [ ] Slow queries, with `EXPLAIN` on the launch-sized data. First suspects: the profile, and the ranking of a season
- [ ] Repeat old against new once more, then the server size, `ARCHITECTURE.md`, the review by a fresh subagent, the pull request

**Measured on 28 December 2026** on a container with 2 cores and 4 GB that runs the production stack, with 1,000 players,
55,000 submissions and 5,000 duels. Old is PR 1, new is this branch, back to back on a quiet disk, judge concurrency 2.

| Public route alone, 20 connections | Old, requests/s | New |
|---|---|---|
| `/users/:username` | 114 | 518 |
| `/problems?limit=50` | 224 | 695 |
| `/problems/:slug` | 675 | 911 |
| `/problems/daily` | 367 | 1,647 |
| `/leaderboard?season=current` | 262 | 649 |
| `/leaderboard?season=all` | 190 | 897 |
| `/duels/live` | 115 | 903 |

| Launch mix: 200 online, 50 duels, 40 submissions at once | Old | New |
|---|---|---|
| p95 of page requests | 4.3 to 5.8 s | 0.06 to 0.5 s |
| Slowest page request | 7.3 s | 1.1 s |
| Socket round trip in a duel, p95 | 1.7 s | 0.03 s |
| Verdicts for 40 different C++ programs, median and slowest | 34.7 s, 54.9 s | 37.8 s, 58.5 s |
| Failed requests | none | none |

Read them with care. An earlier run of the old code had a p95 of 0.3 to 1.9 s, so runs differ by a factor of three or
more, and one pair of runs is not enough for the pull request. What holds in both comparisons: the site stays usable during
a burst. **The judge did not get faster.** A new C++ program costs about 1.3 s of CPU (0.75 compiling, 0.55 for two
containers), so two cores cannot pass about 1.5 a second. More cores are the only real lever.

Turned down: running a program in the container that compiled it. It would save about a fifth of that CPU, but puts
untrusted code next to what a hostile compilation left behind.

## PR 3. Ghost duels

**Approach.** Leaning towards a separate `GhostRun` model: matchmaking, presence, claims, rematches, ratings, history and
`finish()` all assume two participants in a `DuelRoom`, and a second model keeps every one of them untouched. To be
settled, with the reason, in `ARCHITECTURE.md`. The server releases the recording's progress by elapsed time and never
sends anything ahead of it.
**Proof.** Integration tests for release on schedule, the winner by elapsed time, a lost clock job, reload, no rating or
history written, opting out; a browser test in PR 6.

- [ ] Model decision and additive migration
- [ ] Choosing a ghost, honest solo run when there is none, opt-out
- [ ] Timed release, settlement, sweeper
- [ ] Arena offer, run screen, recap and replay
- [ ] `RecordingNotice` updated

## PR 4. First impression and coming back

**Approach.** Fix the five first-visit problems where they occur; a server-driven checklist of four steps; a daily problem
for the player's level; a streak that forgives a day; progress to the next rank. A player's day follows their own time
zone, stored on the account, with UTC as the fallback.
**Proof.** Integration tests with a movable clock; screens at both widths; counts in the admin overview from our own data.

- [ ] First visit, including on a phone
- [ ] Checklist, "tomorrow", daily problem by level, streak, rank progress
- [ ] Admin funnel: steps, next day, after a week

## PR 5. Competitors' complaints

- [ ] `docs/competitor-complaints.md`: theme, link, whether we have it, evidence in our code
- [ ] Report a finished duel, report a statement, pointer to the stress tool
- [ ] Fairness page, each claim backed by a test or code

## PR 6. Tests

- [ ] Each suite 20 times, recent CI runs, ten slowest tests
- [ ] Removals with reasons, fixed waits replaced or explained
- [ ] Playwright in the `stack` job with traces, covering the flows in the brief
