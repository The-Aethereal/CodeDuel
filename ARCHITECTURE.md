# Architecture

This document explains the parts of CodeDuel that are not obvious from the code: what guarantees the system
makes, how it keeps them, and which alternatives were turned down. For setup see the [README](README.md),
for production [deploy/README.md](deploy/README.md).

- [Processes](#processes)
- [The shared contract](#the-shared-contract)
- [Following a submission](#following-a-submission)
- [Duels](#duels)
- [Ghost duels](#ghost-duels)
- [Matchmaking and rating](#matchmaking-and-rating)
- [Realtime](#realtime)
- [Public reads](#public-reads)
- [The judge](#the-judge)
- [Sessions and access](#sessions-and-access)
- [Integrity signals](#integrity-signals)
- [When something fails](#when-something-fails)
- [Observability](#observability)
- [Limits of the design](#limits-of-the-design)

## Processes

| Process | State it keeps | Scaling |
|---|---|---|
| Web (Next.js) | none | any number |
| API (Express, Socket.IO) | open sockets | any number; replicas coordinate through Redis |
| Judge worker | a disposable cache of compiled programs | any number; they share the queue |
| PostgreSQL | everything that must survive | one |
| Redis | queues, presence, matchmaking, rate limits, run results | one, with append-only persistence |

PostgreSQL is the only source of truth. If Redis is wiped, queued submissions are found again by the sweeper,
running duels still end on time, and players in the matchmaking queue have to rejoin.

The API runs four background jobs. Each is safe with several replicas: the duel clock is a BullMQ queue, and
the matchmaker, sweeper and presence sync take a lock in Redis. No lock in Redis is relied on for correctness;
rules that must hold are enforced by row locks in PostgreSQL.

## The shared contract

`packages/shared` holds the request schemas (Zod), response types, socket events, language list, checkers and
rating formulas. The API validates with it, the web app is typed by it, and the judge selects runners from it,
so a change that breaks one of them fails to compile.

`packages/server-kit` holds logic that both the API and the judge execute, above all the duel state machine in
`src/duels.ts`. A duel can be ended by a verdict (judge), by the clock or by a resignation (API), and all three
go through the same function.

## Following a submission

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant P as PostgreSQL
  participant Q as Redis
  participant J as Judge
  B->>A: POST /api/submissions
  A->>P: check and insert, holding the duel's row lock
  A->>Q: enqueue, job id = submission id
  A-->>B: 202
  J->>Q: take the job
  J->>J: compile, or find in the cache
  loop each test, until one fails
    J->>J: run in the sandbox, compare outside it
    J-->>B: submission:test, and duel:progress to the room
  end
  J->>P: store the verdict, only if there is none yet
  J->>P: settle the duel
  J-->>B: submission:update, duel:state
```

Every step can be repeated. Enqueueing twice is harmless because the job id is the submission id. A retried
job deletes the partial results of the earlier attempt. A stored verdict is never overwritten, and counters
change only in the transaction that stores it.

"Run" requests (samples, custom input, stress tests) use a separate queue with their own slots, so people
experimenting do not delay submissions. Their results live in Redis for 15 minutes. In both queues somebody in a duel
comes first, then practice; stress tests and rejudges come last, and even in a duel a stress test lets the opponent's
samples go first. While a program waits, its author sees how many the
judge takes before it.

## Duels

```mermaid
stateDiagram-v2
  [*] --> lobby: create a room
  [*] --> countdown: matched, or rematch
  lobby --> countdown: host starts, both seats taken
  lobby --> cancelled: last player leaves, or idle for 2 h
  countdown --> live: start time reached
  countdown --> finished: resign
  live --> finished: solved, resigned, abandoned or time up
```

`countdown` and `live` are the same stored status, `ONGOING`; the phase follows from comparing `started_at` with
the clock. There is no moment at which a job has to run for a duel to begin.

**Transitions are serial.** Each one locks the room row, then the players' rows in id order. That makes "one
running duel per player", "two players per room" and "one result per duel" hold under simultaneous requests.

**The problem is secret until the start.** Until then the API's view of the room contains no problem, and all
editorials, and the code in recaps and replays of older duels, are locked for both players. Locking only the right ones
would give the problem away. Once the duel is live only its own problem stays locked.

**The first to submit wins, not the first to be judged.** `submitted_at` is taken under the room lock. When an
accepted solution comes in while the opponent has an earlier submission still being judged, the duel waits for
that verdict. A slow language or a busy worker cannot cost anyone a duel. If time runs out while submissions are
in flight, those are judged first; without an accepted one the duel is a draw.

**Clocks.** Browsers measure their offset to the server's clock over the socket and use the sample with the
shortest round trip, so both players see the countdown end together.

**Leaving.** Presence is recorded when a player's last socket in the room closes. After 90 seconds the other
player may claim the win. It is an offer and not automatic, since the opponent may be about to reconnect. Leaving does
not undo a submission: while one of the absent player’s is being judged the claim is refused, for at most five minutes,
so that a stuck judge cannot hold anyone.

**Choosing the problem.** A random published one of the right difficulty that neither player has solved,
preferably one they have not met in a duel. If they have solved everything, one they have not seen for a while.

## Ghost duels

A run is a duel for one: against a recording of a real player, or against the clock when there is no suitable one. The
code is in [`ghosts.ts`](packages/server-kit/src/ghosts.ts) and in `startRun`, `playGhost` and `settleDuel`.

**It is a duel room with one seat taken** (`solo`), and the recording is a reference to what a player submitted in a
finished room. A model of its own was the first idea, because much code assumes two participants. Reading it settled the
question the other way. Nearly everything a run needs is what a room already has: the secret problem and the countdown,
the row lock that decides who was first, submissions attached to it, snapshots, the clock and the sweeper, reconnecting,
recap and replay, and "one running duel per player". The code that needs two people is small and all about results:
`finish()` writes no rating, standing, record or achievement for a run, and claims and rematches refuse one. A second model
would have copied the first list to avoid checks in the second.

**The recording is the second seat.** Its submissions join the list that decides a duel, placed by the time since the
start, and only as far as time has come. The same rule then applies as between two people: the earlier accepted submission
wins, and one still being judged is waited for.

**Its future stays on the server.** Whatever a client is told about a running ghost passes through `ghostUntil`. During the
countdown even the name and date are withheld, because they would lead to the problem. While the run lasts, the recorded
duel's state, recap and replay are closed to the player who races it, and profiles leave out for them what belongs to the
problem. To readers who are signed out the recorded duel is closed as well, because the web server reads it signed out for
the page's title and picture.

**You get what you clicked.** The request says whether it is for a recording or for the clock. If a recording that was
offered is gone, the answer is an error and a new offer, never the other kind.

**One clock job moves from one submission of the recording to the next.** Each time it broadcasts the state and settles.
The state is always computed from the time, so a reload is right without it, and the sweeper replaces a lost job.

**What makes a recording suitable:** a first solve, in a duel or a run, of a problem this player has neither tried nor met,
of their difficulty, against as many tests as the problem has today, by someone who allows it. The closest ratings are preferred.
Players can turn off the use of their recordings; racing one's own is always possible.

**Columns, not enum values.** `solo` is a column although `source` would have been the natural place. An older release cannot
read an enum value it does not know, and rolling back has to work.

## First days

**A day is the player's own.** The browser says which time zone it is in whenever the site is opened, the account keeps it, and
streaks, the activity chart, the daily problem and the checklist all begin a new day at that local midnight. Without a zone it is UTC, and a
visitor's browser sends its zone with the question. The arithmetic is in `packages/shared/src/days.ts`, tested across clock
changes. Seasons still end at one moment for everybody.

**The checklist is worked out, not stored.** `modules/start.ts` asks the tables what the player has done: signed up, solved
something, finished a duel or a run, had a solution accepted on a later day. It cannot disagree with the facts and is the same
on every device. Only "put this away" is a column. Finished, it leaves by itself after two days.

**The daily problem depends on the level** a duel would be set at when the day began, and on the date. Two players of one level
get the same one on the same date, and a win does not exchange it.

**A streak** counts days with an accepted solution and forgives one missed day in a row. The achievement for seven days
forgives none, because it is there to be earned.

**Visitors cannot run code.** One program costs a small server most of a second of CPU, and a signed-out visitor cannot be told
from a script without a captcha or a tracker. Bug Sprint is what they can try: it runs in the browser and costs the server
nothing.

**What the owner sees** in the admin overview is how many new players took each step, came back the next day, and came back in
their second week. It is counted from the same tables, plus one `visit` row per player and day, kept 400 days. A page that is
loaded or looked at again is a visit; a tab left open in the background is not. Nothing goes to an outside service.

## Matchmaking and rating

The queue pairs the longest-waiting player with the closest rating in reach. Reach starts at about 80 points
plus a quarter of the player's rating deviation and grows by 8 points a second. The gap must fit *both* players'
reach, so someone who has just joined is not given a lopsided match because the other has waited long. Two
players who just met are paired again only if nobody else is there.

After 30 seconds without a heartbeat a player can time out. The matchmaker scans for candidates, then
rechecks the queue ticket and heartbeat inside Redis before removing either player. A fresh heartbeat
cancels a stale timeout. Leaving and rejoining creates a new ticket, so an old pairing cannot consume it.
A pairing keeps a copy of each ticket for 30 seconds. If duel creation fails, a player can regain their
place only while that copy matches and neither queue has a newer entry. Leaving or joining again cancels
the restore, even during the database transaction. A crash between removal and creation can still require
a fresh join. Leaving the queue cannot cancel a duel that the matchmaker has already claimed.

Ratings use Glicko-2, starting at 1200 with a deviation of 350. Elo with a fixed K moves a newcomer and a
veteran by the same amount; Glicko-2 moves uncertain ratings quickly and settled ones slowly. The deviation
grows while a player is inactive. Every quarter a new season pulls ratings part of the way to the middle and
raises the deviation. A result counts for the season that is open when the duel ends. Finishing a duel holds a share lock
on that season’s row and closing it needs the exclusive one, so the reset sees every earlier result, later ones land in
the new season, and closed standings never change. Casual duels, and rated ones beyond three a day between the same pair, change nothing.

## Realtime

Socket.IO with the Redis adapter. The judge publishes through the same channel, so events reach a browser
whichever replica holds its socket.

| Room | Who is in it | Events |
|---|---|---|
| `user:<id>` | that user's sockets | `submission:update`, `submission:test`, `run:update`, `match:found`, `match:removed`, `achievement:earned` |
| `duel:<code>` | players and permitted spectators | `duel:state`, `duel:progress` |

- **Reconnecting needs no replay of missed events.** `duel:state` always carries the whole view, and joining a
  room returns it. A client that missed ten events is correct after the next one.
- **Presence is reconciled, not counted.** Joins and leaves trigger a comparison of the stored presence with the
  sockets that are actually in the room. A refresh, a second tab or a crashed replica cannot leave a wrong count.
- **Spectators and opponents get counts only:** tests passed, attempts, the last verdict. Never code.

## Public reads

Profiles, leaderboards, problems and the list of live duels are the same for everyone who asks, and at a launch most
requests ask for them. The API keeps these answers in its own memory. They are fresh for 2 to 60 seconds and are never
served when older than twice that
([`readCache.ts`](packages/backend/src/lib/readCache.ts)).

- **Nothing that depends on the caller goes in.** The leaderboard's `me` and the solve states are read apart and added to
  the shared part.
- **An entry is loaded once,** however many ask together. An expired one is renewed by one caller while the others get the
  old value, so a popular page cannot send all its readers to the database at the moment it expires.
- **People see their own changes.** Your own profile is always read anew. When a duel ends, whichever process ended it
  tells every API replica over Redis to drop the leaderboard, the live list and both profiles. A lost message costs a few
  seconds of an old page.

Redis was turned down as the place for the entries: it would add a round trip and a dependency to save a few queries per
replica.

## The judge

### One program, one container

A container is started for each program and runs all of its tests. PID 1 is a small static C program,
[`runner.c`](packages/judge-worker/docker/runner/runner.c), which the worker drives over the attached stdin and
stdout. Starting a container for every test would add its start-up time to each one, and measuring from outside
would charge that time to the contestant.

For each test the runner forks, sets limits, runs the program, and measures CPU time and peak memory with
`wait4`. Then it kills every remaining process and wipes the files the program left. Being PID 1 protects it: the
kernel drops signals that a container's own processes send to it, so the program cannot kill or stop its judge.

Starting a container takes about a third of a second, so while it has nothing to compile the worker keeps one compile
container ready, for the language it compiled last. It serves one program like any other and is then removed; only its
start happens earlier.

Compilers get about a third of the CPU weight of the other containers. It means nothing on an idle machine. In a burst of
submissions on a host that also runs the site, pages and live events go first and the compilers take what is left.
Contestants' programs keep their full weight: they have a limit on wall time, and one that was only kept waiting would be
stopped for being slow.

### What a program cannot do

| Attempt | What stops it |
|---|---|
| Reach the network | no network, and `socket` is not in the seccomp profile |
| Write outside its directory | read-only root; `/box` is a size-limited tmpfs |
| Gain privileges | non-root user, no capabilities, `no-new-privileges` |
| Attack the kernel | seccomp profile without namespaces, mounts, `bpf`, `io_uring`, `ptrace` and more |
| Fork bomb | process limit, then a kill of everything that beats `fork` |
| Exhaust memory or disk | memory limit without swap; the tmpfs counts towards it |
| Flood the output | 16 MB limit, with backpressure all the way to the program |
| Read the expected output | it never enters the container; comparison happens in the worker |
| Leave something for the next test | processes and files are removed in between |
| Leak a hidden test through a verdict | exit codes and signals are shown for samples only |

Custom checkers are themselves programs and run in a sandbox of their own.

### Verdicts

Time is CPU time, so a busy host does not cause time-outs. A wall-clock limit of twice the time limit plus one
second catches programs that sleep. Each language gets a factor on the time limit and extra memory for its
runtime (`packages/shared/src/languages.ts`). Judging stops at the first test that fails.

`system_error` means the fault is ours. It is retried twice. If it persists, the submission is left out of all
statistics and does not affect the result of a duel.

### Compiled programs are cached, compilers do not share one

The worker stores each compiled program under the hash of its source, compiler flags and image. A rejudge or a
repeated submission skips compilation. ccache on a volume shared by compile containers was considered and turned
down: compilers process hostile input, and one that was subverted could plant an object file for somebody else's
submission. Here only the worker writes to the cache.

### Cleaning up

A container ends when the worker's connection to it closes, so a crashed worker takes its containers with it.
Three more layers cover the rest: each container has a deadline after which its runner exits, Docker removes
containers that have exited, and every minute the workers remove those whose owner has stopped sending heartbeats.

## Sessions and access

- **Access token:** a JWT valid for 15 minutes, kept in memory by the web app. Nothing worth stealing is in
  `localStorage`.
- **Refresh token:** random, in an `httpOnly` cookie, stored as a hash. Each use replaces it. Presenting one that
  was already replaced means it was copied, and ends all sessions descended from that sign-in. A 10-second grace
  period keeps two tabs that wake up together from triggering this.
- **Password reset** sends a link that works once, for 30 minutes, and only the newest one does. The token follows the
  `#`, so it reaches no log; Redis holds its hash. The answer and its timing are the same whether or not the account
  exists. Without SMTP settings nothing of this is shown.
- **Deleting an account** erases the person and keeps the row. Rooms, results and season tables refer to it, and deleting
  it would take the opponents' history along, because a room hangs on its host. The name, address, code, recordings and
  practice go; a placeholder that is suspended for good stays.
- **Bans** take effect at once: sessions are revoked, sockets closed, and a flag in Redis covers access tokens
  that are still valid. The admin role is checked against the database on every use.
- **Rate limits** live in Redis and count against the narrowest identity there is: the user, the session on a refresh,
  the account and address on a wrong password. A campus shares a few addresses between hundreds of people, so per address
  we count only what an attacker needs many of (new accounts, wrong passwords, unknown sessions) and what costs CPU, with
  a high ceiling on everything else. A hit is taken first and given back when the outcome does not count, so parallel
  requests cannot slip past. Locking an account after failures from anywhere was turned down: it would let anyone lock
  anyone out. If Redis is down requests pass: an outage should not lock everyone out.
- **The duel's code** is checked on joining: private duels admit only their players.

## Integrity signals

During duels the web app reports large pastes, time spent away from the tab and a second tab of the same duel. Each has innocent explanations, and a determined cheater can suppress them all. They feed a
score that stands beside the replay in the administrators' list and tells them where to look first, and have no other
effect. Players are told that this is recorded.

## Reports

Anyone with an account can report a player of a finished duel, or a published problem. A report is one row in `reports`. It
changes no result and suspends nobody. Administrators see open reports, oldest first, above the signals. Their answer goes
to the sender, under Settings: a report that vanishes without a word is the complaint heard most about other sites. There
is one report per sender, duel and player, and sending it again corrects it until it is answered. A problem can be reported
anew after an answer. The reported player is not told, and an administrator neither sees nor answers a report about
themselves, because it names its sender. Reports go when either account is deleted.

## When something fails

| Failure | What happens |
|---|---|
| API replica dies | sockets reconnect to another; the full state arrives on joining |
| Judge dies mid-submission | the job is taken over and judged from the start; its containers end by themselves |
| Judging fails three times | `system_error`, and a duel waiting for the verdict moves on |
| Crash between storing and enqueueing a submission | the sweeper enqueues it after a minute |
| The clock job of a duel is lost | the sweeper ends the duel within 30 seconds, and puts a recording back on schedule |
| Redis is down | submissions are refused with a clear error; no limits apply until it is back |
| Deploy or restart | readiness fails first, then requests and jobs in hand finish, then connections close |

## Observability

Logs are JSON with a request id that is also returned in `X-Request-Id` and in error bodies. Passwords, tokens
and cookies are redacted.

`/metrics` on the API and the judge feeds the dashboard and the alerts in `deploy/observability`. The one to watch
is `codeduel_judge_queue_wait_seconds`, the time a submission waits before a worker takes it. When it grows, add
workers.

With `OTEL_EXPORTER_OTLP_ENDPOINT` set, a trace follows a submission from the HTTP request through the queue to
the verdict.

## Limits of the design

- **Sandboxes share the host's kernel.** The profile is narrow, but a kernel exploit could escape. For a public
  site run sandboxes under gVisor (`JUDGE_RUNTIME=runsc`) on a separate host.
- **The judge can create containers,** which amounts to root on its host. The socket proxy in production narrows
  what it can ask of Docker without changing that fact.
- **CPU time varies between machines.** Use the same type for all workers, or a solution near the limit may pass
  on one and fail on another.
- **PostgreSQL and Redis are single instances.** Losing either stops the site until it is back. Backups are taken
  before each deploy; schedule more frequent ones for a site that matters.
- **Locks follow the account.** Nothing stops a player from reading an editorial, or a profile that tells when a recording
  was made, signed out on a second device. A run counts for nothing, so there is little to gain.
