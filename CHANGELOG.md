# Changelog

Versions follow [Semantic Versioning](https://semver.org).

## Unreleased

**Fixed**

- On a slow computer the code editor no longer loses characters while you type
- Undoing a reset or a restored submission no longer takes the last word you typed with it

## 2.2.0 (2026-12-29)

Ready for a crowd: a clearer start for new players, something to play when nobody is online, and a site that stays quick
when everyone submits at once.

**New for players**

- Nobody online? Race a recording: a problem you have not tried, the same clock, and the other side fills in just as it did
  for the player who solved it. It is always marked as a recording, it is your choice, and it never touches your rating or
  record. Without a suitable recording you run against the clock, and your solve can become a recording for others
- Race yourself on a problem you have solved, from its recap
- Turn off the use of your recordings under Settings, Your data
- New here? The home page says what this is in a sentence, and five puzzles can be tried without an account. On phones the
  way to an account is no longer hidden, and places that sent new visitors to a sign-in form now offer an account
- Four first steps after signing up: an account, a short problem, a duel or a run, and coming back the next day, with the
  time it opens. They follow you from device to device and can be put away
- The daily problem fits your level, and your day begins at your own midnight, in Bug Sprint too
- A streak forgives one missed day, and solving something again counts
- The arena says what the ranks and the range are, and how many points are left to the next rank. So does a rated result
- After a wrong answer in practice, the way to the stress test, which looks for a small input that breaks your solution
- Forgot your password? A link by email sets a new one, once the owner has set up SMTP
- Delete your account under Settings. Your name, email, code and recordings go; your opponents keep their results

**Fair play and privacy**

- Report a player from the recap of a finished duel, or a problem from the end of its statement. An administrator answers,
  and you read the answer under Settings, Your data
- A page on how duels are kept fair, and what cannot be seen, linked from the home page, the arena and the footer
- A page on what is stored, who can see it and for how long, and a way to contact the owner, both in the footer
- During a duel, recaps and replays of older duels no longer show code for the same problem, and none at all during the
  countdown, as editorials already did
- Names such as "admin" or "support" can no longer be taken

**Faster**

- Running your code in a duel goes before practice, and stress tests come last. While you wait for the judge you see how
  many programs are before yours
- Profiles, the leaderboard, problems and live duels are answered from memory for a few seconds. Your own profile and the
  leaderboard after a duel are always up to date
- Signing in no longer holds up everyone else's requests while a password is checked
- A burst of submissions no longer slows the whole site down, and a program sent to a quiet judge starts sooner
- A profile costs the same however many submissions everyone else has made

**Fixed**

- Hundreds of people behind one address, such as a college or a hostel, can sign up, sign in and reload. Limits per
  address now count new accounts, wrong passwords and unknown sessions, not every request. `RATE_LIMIT_SCALE` can be
  set in production
- Claiming a win waits for the verdict on what the absent player had already submitted, for at most five minutes
- A duel that runs across the end of a season counts for the new one, so final standings stay final, and a rating won at
  that very moment is no longer lost
- Practice waiting to be judged no longer keeps a player from submitting in a duel, a rejudge by an administrator does not
  hold up its authors, and one person can have three runs at a time, so nobody fills the queue for everyone
- A player has one lobby at most, even from two devices at once. A duel cannot start against a suspended player, and a
  problem cannot be hidden while a duel is on it
- A double click no longer sends something twice. It could open two lobbies, or leave the queue it had just joined
- Losing the connection shows at once, and a button pressed without one says so instead of sending minutes later
- Your code is saved while you type. It used to wait for a pause, so a browser that crashed took everything since the
  last one along
- The recording of a long duel runs to its end. It used to stop after 40 minutes of typing
- Text that cannot be stored, such as a NUL character, is refused with a clear message instead of an error on our side
- The recap of a closed lobby says so, and "try again in 30 s" is no longer said twice
- A profile called the rank of all time "this season"
- A button of a dialog no longer does nothing when it lies above the divider between two panes

**For whoever runs a site**

- Administrators see how many new players take each step and come back
- `deploy/restore.sh` puts a backup back. The way described before left newer tables behind, and the next deployment
  failed on them
- `deploy.sh` remembers the ports it was first given instead of moving the site to 80 and 443 on the next run

**Updating from 2.1.0:** nothing to do by hand. `deploy.sh` makes a backup and applies five migrations, which only add to the
database. New and optional in `deploy/.env`: `SMTP_URL` and `MAIL_FROM` for password links, `CONTACT_EMAIL`, and
`RATE_LIMIT_SCALE`.

## 2.1.0 (2026-12-24)

A new interface for the whole site, in six themes.

- Choose between Apparatus, Enamel, Treatise, Overprint, Grandstand and Undertone, or match your system. Press
  `t` anywhere. A saved dark or light setting becomes Apparatus or Enamel
- The duel clock and both scores lead the duel room, with the strip edge to edge below them
- One timeline on the recap page is both the chart and the replay control
- The arena shows the rating range you would be matched in before you queue
- On phones, a bar at the bottom for the main sections, and Run and Submit within reach of the thumb
- Fixed: "Reset to the template" could stay disabled after a reload, and clearing the problem filters could
  bring an old search back
- Bug Sprint is played on the duel’s own scoreboard, and the bugs you miss count for the other side

Also new:

- Play Bug Sprint solo or challenge a friend on the same five snippets without an account.
- Share a replay at a specific millisecond, tap the timeline or jump to a verdict from the event list.
- Preserve both players’ opening and closing frames while limiting replay source data to 8 MiB.
- Recheck queue entries and heartbeats together before expiry or pairing to protect recent rejoins.
- Run the CI proxy on loopback ports 18080 and 18443 and wait for readiness before starting the duel test.

## 2.0.0 (2026-12-24)

A rebuild of CodeDuel around live, ranked 1v1 duels.

### Duels
- Ranked and casual matchmaking, private lobbies with a code, rematches and spectators
- A countdown synchronised to the server's clock, and progress that streams in test by test
- Reconnecting puts a player back where they were; long absences can be claimed against
- Recap pages with a replay of how both players wrote their solution
- Glicko-2 ratings, quarterly seasons, a leaderboard and achievements

### Judge
- Every program runs in its own container without network, capabilities or a writable root filesystem
- C++, Python, Java, JavaScript, TypeScript, Go and Rust, with custom checkers
- A judge that dies mid-run has its submissions picked up by another within about 20 seconds

### Problems
- 301 original problems (119 easy, 122 medium, 60 hard), each with an editorial
- Run samples or your own input, and stress-test a solution against a brute force

### Accounts and administration
- Sign in with Google, GitHub, Discord or GitLab, or with a password
- A problem editor, rejudging, queue controls, user management and integrity signals

### Running it
- One script deploys the whole stack with HTTPS, backs up the database first and checks the result
- Prometheus metrics, alert rules, a Grafana dashboard and OpenTelemetry traces
- Published images for every service and sandbox

### Upgrading from version 1
- Ratings, submissions and duels are kept. The database needs one extra step, described in
  [deploy/README.md](https://github.com/The-Aethereal/CodeDuel/blob/main/deploy/README.md#upgrading-a-version-1-database)
- Everyone has to sign in again

[All changes](https://github.com/The-Aethereal/CodeDuel/pull/1)
