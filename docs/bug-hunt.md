# Bug hunt before the launch

What was found by using 2.1.0 the way 1,000 people will, and by attacking it. Only what was reproduced is listed as a
finding; suspicions have their own list. This page cannot promise that there are no more bugs. It says where we looked.

**Severity.** High: loses data, breaks fairness, leaks something or blocks players. Medium: wrong or confusing for some.
Low: a rough edge.

## Findings

| # | Finding | How to reproduce on 2.1.0 | Severity | Status |
|---|---|---|---|---|
| 1 | A campus is locked out: 10 sign-ups an hour, 50 logins in 5 minutes and 60 reloads a minute per address | `campus.test.ts` | High | Fixed |
| 2 | About 30 signed-out visitors behind one address use up its 300 requests a minute, because the home page asks for live duels every 6 seconds | `campus.test.ts`, "look around without an account" | High | Fixed |
| 3 | A player can read a solution to the problem they are duelling on, in the recap and replay of an older duel | `duels.test.ts`, "code of older duels" | High | Fixed |
| 4 | A claimed win ignores the absent player's submission that is still being judged | `duels.test.ts`, "absent player" | High | Fixed |
| 5 | A duel across a season change rewrites the closed season's standings | `seasons.test.ts`, first test | High | Fixed |
| 6 | The season's soft reset overwrites a rating that changes at the same moment | `seasons.test.ts`, second test | High | Fixed |
| 7 | The soft reset deadlocks with a duel that ends: the player gets an error 500 | `seasons.test.ts`, third test | High | Fixed |
| 8 | Three practice submissions waiting for the judge keep their author from submitting in a duel | `duels.test.ts`, "held up by practice" | High | Fixed |
| 9 | One person can queue 30 stress tests of up to 45 seconds, and everybody's sample runs wait behind them | `content.test.ts`, "leave room for everyone else" | High | Fixed |
| 10 | An administrator's rejudge counts as the authors' own submissions in flight and blocks them | `content.test.ts`, rejudge | Medium | Fixed |
| 11 | The recording of a duel stops after 600 frames, 40 minutes of typing, in duels of up to 120 | `realtime.test.ts`, "long duel" | Medium | Fixed |
| 12 | Hiding a problem during a duel takes the statement away and refuses submissions | `content.test.ts`, "keeps a problem in place" | Medium | Fixed: refused until the duel is over |
| 13 | A double click sends twice: two lobbies, or joining and leaving the queue | Double-click "Open a lobby" in the arena | Medium | Fixed in the shared button |
| 14 | Without a connection, Submit says "Sending your code" for as long as it lasts, then sends. So would Resign | Turn the network off, press Submit | Medium | Fixed: fails at once and says so |
| 15 | The page notices a lost network only when the socket times out, up to 45 seconds later | As above, watch the top bar | Medium | Fixed |
| 16 | A lobby can start, rated, against someone suspended after they joined | `duels.test.ts`, "suspended" | Medium | Fixed |
| 17 | Creating lobbies from several devices at once leaves one player in all of them | `duels.test.ts`, "more than one device" | Low | Fixed |
| 18 | NUL characters or broken emoji in any text field end in an error 500 | `content.test.ts`, "cannot be stored" | Low | Fixed: 400 |
| 19 | The recap of a closed lobby says "not finished yet, watch it live" | Open a lobby, close it, add `/recap` | Low | Fixed |
| 20 | Offering a rematch to someone who is busy shows the room code of their other duel, even a private one | `duels.test.ts`, "keeps the code of another duel" | Low | Fixed |
| 21 | "Too many requests, try again in 30 s Try again in 30 s." | Any rate limit in the web app | Low | Fixed |
| 22 | `scripts/build-sprint.mjs` fails on Node 22.12, which `package.json` allowed | `node scripts/build-sprint.mjs` | Low | Fixed: 22.13 |
| 23 | A backup restored as the deployment guide described leaves newer tables behind, and the next deployment fails | Migrate a copy forward, `pg_restore --clean` an older dump, migrate again | High | Fixed: `deploy/restore.sh` |
| 24 | A browser that crashes while someone types without a pause loses everything since the last one | Type steadily, crash the tab, open the page again | High | Fixed: saved every 400 ms |
| 25 | `deploy.sh` forgets ports given on its first run, so the next deployment publishes the site on 80 and 443 | Deploy with `HTTP_PORT=127.0.0.1:18080`, then run `deploy.sh` again | Medium | Fixed: kept in `deploy/.env` |

An independent review of the fixes found more, in the fixes themselves. All were confirmed, by a failing test where the
behaviour can be tested, and corrected before the pull request: signed-in people counted per address on public pages;
many correct logins at the same moment refused as wrong passwords; refused sign-ups using up the daily allowance; a
rejudge still blocking recent authors; verdicts written onto an account that was just deleted; a placeholder name that
could be taken to block a deletion; code of finished runs kept for hours in the queue; a claim that could be refused for
longer than five minutes; and an unquoted mail setting that would have stopped every later deployment.

Fixes 13, 14, 15 and 24 need a browser to be tested. `browser-tests/duel.spec.ts` and `practice.spec.ts` cover them, and
each of those tests failed when the old behaviour was put back.

## Known and left alone

- A problem can be hidden in the milliseconds in which a duel starts on it. Closing the gap needs a lock on the problem
  that verdicts take in the opposite order, and the harm is one duel an administrator interrupted.

## Checked and found sound

- Every main screen signed in and out, at 390 and 1440 px, in Apparatus and Enamel, with a 20-character name: no sideways
  scrolling, no console errors beyond expected 404s, no loading state that never ends.
- In a browser with two players: lobby to result to rematch, reload during a duel (the draft and the seat are kept), a
  session that ends during a duel, two tabs of one duel, matchmaking while browsing another page.
- A judge error in a duel, and a verdict that arrives after a resignation.
- Editing, publishing and rejudging in the admin area, with non-Latin text; the integrity page with a real signal.
- Watching a duel signed out on a phone; dragging and tapping the replay by touch; stress test, counterexample and
  custom input; one draft per language.
- Password reset with a real mail exchange, and account deletion, at both widths.
- Backup, restore, a file that is not a backup, and a restore that fails half-way, against the production stack.
- Rolling back: the migrations of 2.1.0 run cleanly on a database that a newer release has changed.

## Suspicions, not reproduced

- If the API stops between claiming and creating a rematch, `rematch_code` stays `PENDING` and that pair cannot rematch.

## Not reached yet

- Sign-in with real providers (tests use a stand-in), browsers other than Chromium, real phones, gVisor and ARM servers.
- Starting the 2.1.0 images themselves on an upgraded database. Only their migrations were tried.
