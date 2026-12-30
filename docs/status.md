# Project status

Where CodeDuel stands, how it got here and where to pick it up. Read this first when you come back to the project.

**As of 29 December 2026, version 2.2.0.** Facts about the server and the open work go out of date; update this page
with each release. The other documents describe how things work and are kept current with the code.

- [At a glance](#at-a-glance)
- [Where to find what](#where-to-find-what)
- [What happened, 23 to 29 December 2026](#what-happened-23-to-29-december-2026)
- [Decisions and why](#decisions-and-why)
- [The live site](#the-live-site)
- [Picking the work up again](#picking-the-work-up-again)
- [Open work](#open-work)
- [Not verified](#not-verified)
- [Traps already found](#traps-already-found)

## At a glance

| | |
|---|---|
| Latest release | [v2.2.0](https://github.com/The-Aethereal/CodeDuel/releases/tag/v2.2.0) |
| Live site | <https://13-207-73-242.sslip.io>. From 29 December 2026 it ran everything in 2.2.0, before the release was tagged |
| What runs right now | `/health/ready` on the live site reports its version |
| Tests | 173 unit, 143 API integration, 62 sandbox, 15 in a browser, and a scripted duel against the production images |
| Content | 301 original problems: 119 easy, 122 medium, 60 hard |

## Where to find what

| Question | Go to |
|---|---|
| What the product does, how to run it locally | [README.md](../README.md) |
| How duels, the judge, ratings and sessions work, and why | [ARCHITECTURE.md](../ARCHITECTURE.md) |
| Deploying, updating, rolling back, backups, sign-in providers, releases | [deploy/README.md](../deploy/README.md) |
| Themes, design tokens, rules for components | [design.md](design.md) |
| What changed in each version | [CHANGELOG.md](../CHANGELOG.md) |
| Workflow for a change, adding a problem | [CONTRIBUTING.md](../CONTRIBUTING.md) |
| How submitted code is contained, reporting a weakness | [SECURITY.md](../SECURITY.md) |

And in the code:

| To change | Start in |
|---|---|
| An API endpoint | `packages/backend/src/modules`, one file per area. Its request schema is in `packages/shared/src/schemas.ts` |
| Rules of a duel | `packages/server-kit/src/duels.ts`, the one state machine that the API and judge both use |
| Matchmaking, duel clock, clean-up jobs | `packages/backend/src/jobs` |
| Live updates | `packages/backend/src/realtime`, events in `packages/shared/src/events.ts` |
| Judging and the sandbox | `packages/judge-worker/src/judge`, `src/sandbox`, and `docker/runner/runner.c` |
| Languages and their limits | `packages/shared/src/languages.ts` |
| Ratings | `packages/shared/src/rating.ts` |
| A screen | `packages/frontend/src/features`, one folder per area. Routes are in `src/app` |
| Bug Sprint | `packages/frontend/src/features/sprint`, offline build in `scripts/build-sprint.mjs` |
| Problems | `packages/database/prisma/problems/library` |
| Database schema | `packages/database/prisma/schema.prisma`, then `npm run db:migrate` |
| CI, releases, deployment record | `.github/workflows` |

## What happened, 23 to 29 December 2026

Before this, version 1 (June 2026) had friends-only rooms with a code, Elo ratings, and Python and C++ judged in
plain containers. It could not be put online safely: the web app called `localhost:4000`, PostgreSQL and Redis were
open on every network interface with a weak password or none, and compiling had no time or memory limit.

1. **Version 2, a rebuild** ([#1](https://github.com/The-Aethereal/CodeDuel/pull/1)). One shared contract between web
   app, API and judge; real migrations; matchmaking, Glicko-2, seasons, spectators, rematches and replays; a judge for
   seven languages with its own sandbox runner; an admin area; monitoring; CI; and a one-command deployment.
2. **Online for the first time.** Hosting was compared, an AWS server set up, and the stack deployed to it with HTTPS
   and nightly backups.
3. **Sign-in providers, a fixed address and the problem library**
   ([#16](https://github.com/The-Aethereal/CodeDuel/pull/16)). Google, GitHub, Discord and GitLab sign-in, a script
   that follows the server's address, and the library grown from 16 to 301 problems.
4. **Release 2.0.0.** Releases built from tags, images on GitHub's registry, a recorded deployment, contributing and
   security guides, and the MIT license.
5. **Bug Sprint and fairer matchmaking** ([#17](https://github.com/The-Aethereal/CodeDuel/pull/17)). A debugging game
   that needs no account, links to an exact replay moment, and fixes for races between leaving, rejoining and pairing.
6. **A redesign in six themes** ([#18](https://github.com/The-Aethereal/CodeDuel/pull/18)). Six directions were built
   side by side in a theme lab, then every screen was rebuilt on one set of design tokens. The lab has been removed.
7. **Release 2.1.0,** containing 5 and 6, deployed to the live site and checked there on desktop and phone width,
   including sign-in, a sample run and an accepted submission. It needed no database migration.
8. **Ready for 1,000 users** ([#19](https://github.com/The-Aethereal/CodeDuel/pull/19), [#20](https://github.com/The-Aethereal/CodeDuel/pull/20), [#21](https://github.com/The-Aethereal/CodeDuel/pull/21), [#22](https://github.com/The-Aethereal/CodeDuel/pull/22), [#23](https://github.com/The-Aethereal/CodeDuel/pull/23), [#24](https://github.com/The-Aethereal/CodeDuel/pull/24)). A bug hunt before the launch, a load test with
   what it led to, races against recordings, a path for new players, reports with answers, and tests in real browsers.
   [improvement-plan.md](improvement-plan.md) has the measurements, [bug-hunt.md](bug-hunt.md) the bugs,
   [competitor-complaints.md](competitor-complaints.md) what others get wrong and [fair-play.md](fair-play.md) the proof for
   what the site claims.
9. **Release 2.2.0,** containing 8. Five migrations, which only add.

## Decisions and why

[ARCHITECTURE.md](../ARCHITECTURE.md) gives the technical ones. These are the others:

- **Hosting is a real virtual machine.** The judge starts containers, which rules out Vercel, Render, Railway and
  Heroku. Oracle's free tier was turned down because it reclaims idle machines, and this one is idle most of the time.
  Azure for Students is the fallback if AWS stops being an option.
- **The server is off between demonstrations,** to save credit. A stopped server costs only its disk and address.
- **No domain was bought.** The free `sslip.io` name contains the server's address, so that address must not change.
- **All problems are original.** Statements from AtCoder, LeetCode, CSES and similar sites cannot be copied. Each problem
  has two solutions that must agree on every test, and every main solution was accepted by the real judge.
- **All six themes stay** and each player picks one. Apparatus is what new visitors see; Enamel is its light
  counterpart for "match my system".
- **Test data was left on the live site on purpose:** the players `ada_…` and `bix_…`, their two duels, and most of the
  submissions come from automated checks.
- **Commits carry no AI co-author line,** so that the contributors list shows only the owner.

## The live site

One AWS server in Mumbai: `c7i-flex.large` (2 cores, 4 GB of memory, 4 GB of swap), 30 GB disk, Ubuntu 26.04. The
checkout is `~/CodeDuel`, on the release's tag, and the images are built on the server. Secrets exist only in
`deploy/.env` there. Google and GitHub sign-in are switched on; Discord and GitLab are not.

**For a demonstration**

1. Start the instance in the AWS console and wait a minute or two. Everything comes back by itself.
2. Open `/health/ready`. It should say `ok` and the version you expect.
3. To show a duel, sign in as two players: one normal window and one private.
4. Afterwards choose **Stop**. **Terminate** can delete the server and its data.

**Keep in mind**

- **Do not release the Elastic IP**, even while the server is stopped. The address is part of the site's name, and it is
  also registered with Google and GitHub and written in `README.md`, `.github/workflows/deployment.yml` and the
  repository's About box. A new address means changing all of them.
- **The AWS plan ends** when its credit is used up or six months after sign-up, whichever is first. Check the date under
  Billing in good time and copy a backup off the server before then.
- **Backups:** `deploy.sh` makes one before every update. The nightly one runs at 21:17 UTC and only if the server is on,
  so with a server that is mostly off it rarely happens. Run `./deploy/backup.sh` after anything worth keeping. All
  backups are on the server's own disk.
- **Disk:** an update can fill about 9 GB with build cache. Check `df -h /` first; below roughly 10 GB free, run
  `docker builder prune`, which leaves the site and its data alone. It had 16 GB free after 2.1.0.
- **If SSH times out,** the instance's security group may only allow an address you no longer have.

## Picking the work up again

```bash
git clone -c core.longpaths=true https://github.com/The-Aethereal/CodeDuel.git   # the option matters on Windows
```

Then follow the [quick start](../README.md#quick-start). After a restart of an existing copy, `npm run infra:up` and
`npm run dev` are enough; run `npm run judge:images` again if anything under `packages/judge-worker/docker` changed.

To ship: branch from `main`, open a pull request, wait for the four CI jobs, merge. **Merging does not deploy.** Follow
[Making a release](../deploy/README.md#making-a-release): changelog section and version, tag, then `deploy.sh` on the
server. The version is in the root `package.json`, every `packages/*/package.json`, `package-lock.json` and
`packages/backend/src/http/endpoint.ts`. The release fails if the changelog has no section for the tag.

To undo 2.2.0, run `git checkout v2.1.0 && ./deploy/deploy.sh` in `~/CodeDuel` on the server. 2.1.0 starts on the newer database and
ignores what it does not know. Let runs against recordings end first: 2.1.0 would treat one as a duel.

## Open work

Nothing here is urgent.

- **Dependency updates.** Fourteen Dependabot pull requests are open. Take them one at a time. On 29 December 2026 CI failed
  for [#12](https://github.com/The-Aethereal/CodeDuel/pull/12), [#13](https://github.com/The-Aethereal/CodeDuel/pull/13), [#14](https://github.com/The-Aethereal/CodeDuel/pull/14) and [#26](https://github.com/The-Aethereal/CodeDuel/pull/26).

  | Pull requests | Update | Care needed |
  |---|---|---|
  | [#26](https://github.com/The-Aethereal/CodeDuel/pull/26) | Seven minor and patch npm updates | Start here, and find out why `npm ci` or a check fails |
  | [#3](https://github.com/The-Aethereal/CodeDuel/pull/3), [#5](https://github.com/The-Aethereal/CodeDuel/pull/5), [#7](https://github.com/The-Aethereal/CodeDuel/pull/7), [#9](https://github.com/The-Aethereal/CodeDuel/pull/9), [#10](https://github.com/The-Aethereal/CodeDuel/pull/10) | GitHub Actions, major versions | CI covers most; the image and login actions run only in a release |
  | [#12](https://github.com/The-Aethereal/CodeDuel/pull/12), [#13](https://github.com/The-Aethereal/CodeDuel/pull/13), [#14](https://github.com/The-Aethereal/CodeDuel/pull/14), [#15](https://github.com/The-Aethereal/CodeDuel/pull/15) | Prisma 8, ioredis 6, tsup 9, supertest types 7 | Major versions; read the migration notes. Prisma is the big one |
  | [#2](https://github.com/The-Aethereal/CodeDuel/pull/2), [#4](https://github.com/The-Aethereal/CodeDuel/pull/4), [#6](https://github.com/The-Aethereal/CodeDuel/pull/6), [#8](https://github.com/The-Aethereal/CodeDuel/pull/8) | Python 3.15, Java 24, Go 1.27 and GCC 15 in the sandboxes | Changes what players' code runs on. Run the sandbox tests and rejudge the reference solutions |

- **Copy backups off the server regularly.** The owner has one copy elsewhere, taken just before the update to 2.1.0.
- **Answer reports.** They are under Admin, Integrity. The fairness page promises an answer. An administrator does not see
  reports about themselves, so with only one of them nobody does.
- **Problem quality.** About 30 of the 301 statements were read through by a reviewer; the rest passed the automated checks
  only. A few medium and hard problems may accept a slow solution in fast C++, for example `the-mule-and-the-inns`,
  `the-cable-nobody-can-spare`, `noticeably-warmer` and `clean-sweeps`.
- **Small gaps:** the command palette opens a profile only by its exact name, because the API has no user search. In the
  admin area, expected outputs over 8 KB cannot be generated and have to be imported.
- **Merged branches** still on GitHub and safe to delete: `design/theme-lab`, `docs/project-status`, `feat/fair-play`,
  `feat/first-visit`, `feat/ghost-duels`, `feat/platform-overhaul`, `fix/launch-blockers`, `improve/duel-experience`,
  `perf/launch-load` and `test/browser-suite`. Keep `pr-screenshots`: pull requests show pictures from it.
- **Before a real public launch:** gVisor and a separate judge host, as described under
  [Hardening the judge](../deploy/README.md#hardening-the-judge).

## Not verified

- The rollback above has not been tried with the old images. The migration step of 2.1.0 was run on a 2.2.0 database and finds
  nothing to do, and `deploy/restore.sh` was rehearsed against the production stack on 28 December 2026.
- gVisor, ARM servers and Discord or GitLab sign-in with real keys.
- Password links through a real mail provider. The tests use a stand-in.
- Real phones and browsers other than Chromium ones. Phone layouts were checked at emulated widths.
- Deleting a problem in the admin area since the redesign. The rest of it was checked, see [bug-hunt.md](bug-hunt.md).

## Traps already found

- **Sandboxes that die at random on start.** Docker can forward the options of `container.attach()` into the program's
  input. `packages/judge-worker/src/sandbox/sandbox.ts` attaches with an empty body for that reason; keep it.
- **Crashing programs that hang.** A core dump limit of 0 is ignored when dumps are piped to a handler. `runner.c` sets 1.
- **`deploy.sh` in Git Bash on Windows** needs `MSYS_NO_PATHCONV=1` in front, or Docker gets a rewritten path for its socket.
- **Dialogs opened inside a pane** keep their `z-index`. Without it the divider between the panes takes the clicks above it.
- **`localhost` on Windows** can resolve to IPv6, where Docker does not publish the ports. Development uses `127.0.0.1`.
- **Port 443 on GitHub's runners** can be taken. CI binds the proxy to loopback ports 18080 and 18443.
- **A theme that sets `background` on an input** removes the arrow of select boxes. Set `background-color`.
- **Monaco accepts only six-digit hex colours** and shows anything else as red. `packages/frontend/src/components/code-editor.tsx`
  converts the theme's colours; pass new ones through the same conversion.
- **Do not pass `value` to `@monaco-editor/react`.** It writes a value that is a few keys old over what was typed since, which
  lost a third of the characters on a slow computer. `code-editor.tsx` tells its own text from text that comes from outside.
