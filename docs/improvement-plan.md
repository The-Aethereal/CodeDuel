# Improvement plan: ready for 1,000 users

Six pull requests in order of launch risk. All are merged and make up version 2.2.0. This file keeps what was measured and
decided on the way.

**Baseline, 28 December 2026, `4ae9fa2`, Windows 11 with Docker Desktop, 20 threads, Node 22.12.** Lint, types, unit,
integration (45 s), sandbox (90 s), production build and `npm run e2e` pass. `scripts/build-sprint.mjs` fails on Node
22.12, which `package.json` allows: it needs 22.13. `scripts/check-sprint.py` was not run here (no Python); CI runs it.

| PR | Branch | State |
|---|---|---|
| 1. Launch blockers | `fix/launch-blockers` | merged: [#19](https://github.com/The-Aethereal/CodeDuel/pull/19) |
| 2. Performance | `perf/launch-load` | merged: [#20](https://github.com/The-Aethereal/CodeDuel/pull/20) |
| 3. Ghost duels | `feat/ghost-duels` | merged: [#21](https://github.com/The-Aethereal/CodeDuel/pull/21) |
| 4. First impression and coming back | `feat/first-visit` | merged: [#22](https://github.com/The-Aethereal/CodeDuel/pull/22) |
| 5. Competitors' complaints | `feat/fair-play` | merged: [#23](https://github.com/The-Aethereal/CodeDuel/pull/23) |
| 6. Tests | `test/browser-suite` | merged: [#24](https://github.com/The-Aethereal/CodeDuel/pull/24) |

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
- [x] Run priorities and place in the queue, looked at in a browser at both widths
- [x] Passwords hashed off the main thread, two at a time
- [x] Judge: compilers yield to the site, one compile container kept ready. A third slot on two cores: no reliable gain
- [x] Slow queries: one index, for what a profile counts. A whole launch minute costs the database about 3 seconds
- [x] Old against new, three rounds, alternating; reviewed by a fresh subagent

**Measured on 29 December 2026** on a container with 2 cores and 4 GB that runs the production stack, with 1,000 players,
55,000 submissions and 5,000 duels. Old is `main` after PR 1. Old and new took turns, each waiting for a quiet disk and
CPU, so a slow spell of the machine hit both. Ranges are over the rounds.

| Launch mix: 200 online, 50 duels, 40 programs and 40 sign-ins at once (3 rounds) | Old | New |
|---|---|---|
| Page requests, p95 of the slowest route | 5.9 to 7.3 s | 0.05 to 0.07 s |
| Slowest page request | 6.7 to 7.8 s | 0.12 to 0.14 s |
| Socket round trip in a duel, p95 | 1.1 to 1.5 s | 0.006 to 0.008 s |
| 40 people signing in together, median | 5.5 to 7.6 s | 2.3 to 2.9 s |
| 40 different C++ programs, median wait | 15 to 24 s | 13 to 16 s |
| The same, slowest | 28 to 40 s | 25 to 31 s |
| One new C++ program, quiet judge, median of 8 | 0.77 to 0.99 s | 0.57 to 0.61 s |
| Failed requests, wrong verdicts | none | none |

| Public route alone, 20 connections (2 rounds) | Old, requests/s | New |
|---|---|---|
| `/users/:username`, one | 197 to 212 | 1,333 to 1,692 |
| `/users/:username`, any of 100 | 130 to 202 | 1,190 to 1,263 |
| `/problems/:slug`, any of 100 | 957 to 1,069 | 1,758 to 1,894 |
| `/problems?limit=50` | 265 to 376 | 1,375 to 1,497 |
| `/problems/daily` | 498 to 605 | 2,966 to 3,113 |
| `/leaderboard?season=current` | 342 to 368 | 1,164 to 1,194 |
| `/leaderboard?season=all` | 277 to 307 | 1,731 to 1,852 |
| `/duels/live` | 210 to 212 | 1,574 to 1,635 |

**What it means**

- Public reads are 2 to 8 times faster. In a burst, pages are about 100 times faster, because compilers no longer take the
  CPU from them and checking a password no longer stops the whole API.
- **Judging a burst did not get much faster.** A new C++ program costs about 1.3 s of CPU, 0.75 of it compiling.
- **Server size: the present one, 2 cores and 4 GB, carries this mix.** The stack used under 2 GB of memory.
- **Four cores were tried and did not clearly shorten the wait** (median 16 to 19 s with 2 slots, 11 to 39 s with 4). On
  this machine something besides the CPU limits the judge, probably starting containers on a virtual disk. A real server
  may differ, so measure there before paying for more. If waits matter, a separate judge host is the better money, and
  `docs/status.md` asks for one anyway.

Turned down: running a program in the container that compiled it. It would save about a fifth of the CPU, but puts
untrusted code next to what a hostile compilation left behind.

## PR 3. Ghost duels

**Approach.** A run is a `DuelRoom` with one seat taken, and the recording a reference to a player's submissions in a finished
room. A separate model was considered first; `ARCHITECTURE.md` says why not. The server releases the recording's progress by
elapsed time and never sends anything ahead of it.
**Proof.** Integration tests for release on schedule, the winner by elapsed time, a lost clock job, reload, no rating or
history written, opting out; a browser test in PR 6.

- [x] Model decision and additive migration
- [x] Choosing a ghost, honest solo run when there is none, opt-out
- [x] Timed release, settlement, sweeper
- [x] Arena offer, run screen, recap and replay, looked at in all six themes
- [x] `RecordingNotice` updated

## PR 4. First impression and coming back

**Approach.** Fix the five first-visit problems where they occur; a server-driven checklist of four steps; a daily problem
for the player's level; a streak that forgives a day; progress to the next rank. A player's day follows their own time
zone, stored on the account, with UTC as the fallback.
**Proof.** Integration tests with a movable clock; screens at both widths; counts in the admin overview from our own data.

- [x] First visit, including on a phone. Visitors still cannot run code; `ARCHITECTURE.md` says why
- [x] Checklist, "tomorrow", daily problem by level, streak, rank progress
- [x] Admin funnel: steps, next day, after a week

## PR 5. Competitors' complaints

- [x] `docs/competitor-complaints.md`: theme, link, whether we have it, evidence in our code
- [x] Report a finished duel, report a statement, pointer to the stress tool
- [x] Fairness page, each claim backed by a test or code: `docs/fair-play.md`

## PR 6. Tests

**The impression that the tests are slow, flaky and full of junk did not hold.** 29 December 2026, Windows 11, Node 22.12:

| Suite | Tests | 20 runs | One run | Slowest |
|---|---|---|---|---|
| Unit, five packages | 173 | all passed | 2 to 5 s each | 0.4 s: every day of two years in nine time zones |
| Integration | 143 | all passed | 40 s | 5.5 s: a whole duel, through its real countdown of 5 s |
| Sandbox | 62 | all passed | 52 s | 2.6 s: a fork bomb |

**CI.** Nine of the last 40 runs failed, none in a test suite. Three were dependency updates that did not fit, one a refused
push to the image registry, and two the same mistake in the end-to-end script, since corrected. Three failed now and then
because a port was taken on GitHub's machine, until the workflow moved to other ports on 24 December. The `stack` job takes 5 to 7 minutes: about 110 s to build the application's
images, 85 s for the judge's and 77 s to load 301 problems. The integration tests take 20 s. Caching image layers between
runs would be the way to a faster CI, not fewer tests.

**Nothing was removed.** Mutation testing (Stryker, run on a copy) broke the code under the unit tests in about 1,900
small ways. Nine kinds of test noticed none of them, because they check data or code outside the mutated files; broken
by hand, they all failed. Most tests that noticed nothing alone are single rows of a table. The integration and sandbox
tests were judged by reading only.

**Fixed waits.** `duels.test.ts` and `realtime.test.ts` waited 150 to 200 ms to show that nothing had happened. They now
wait until the server has drawn its conclusion: `leave` for a closed connection, `caughtUp` for an event that must not
arrive. `isolation.test.ts` waits until the program runs in its container. What is left are the pauses between two looks at
a condition, and programs that sleep because sleeping is what is tested.

- [x] Each suite 20 times, recent CI runs, ten slowest tests
- [x] Removals with reasons, fixed waits replaced or explained
- [x] Playwright in the `stack` job with traces, covering the flows in the brief
