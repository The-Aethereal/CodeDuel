# What the fairness page claims, and where it is proved

The page is `packages/frontend/src/app/fair-play/page.tsx`. Change a sentence there and its row here together. A claim that
loses its proof goes from the page. Paths are under `packages/`; test files are in `backend/test/integration` unless named.

| Claim | Proof |
|---|---|
| Everyone in the queue has an account and pressed the button. No bots | `fairplay.test.ts` "has nobody in the queue but…". `joinQueue`, called by `backend/src/modules/matchmaking.ts` alone, is the only way in. `scripts/e2e.mjs` and `load.mjs`, which play with scripted accounts, refuse any address but this computer's |
| Recordings are labelled with their date and start only on request | `ghosts.test.ts`; `.ghost-tag` in `frontend/src/features/duel/duel-header.tsx`; `RaceButton` is the only caller |
| Three duels a day between the same two count, further ones are unrated | `fairplay.test.ts` "rates a limited number…"; `ratedAllowed` in `server-kit/src/duels.ts` |
| Same problem, same moment, one clock on the server | one `duel_rooms` row holds problem, start and end for both; `duels.test.ts` "is a draw when time runs out, decided by the clock job alone" |
| Nobody is told the problem before the countdown ends | `duels.test.ts` "are refused before the start, without naming the problem" |
| A problem neither has solved, as long as there is one | `fairplay.test.ts` "sets a problem neither player has solved…" |
| The first correct solution submitted wins | `duels.test.ts` "belongs to whoever submitted first, even if judged later" |
| A new container for every submission, no network; limits by problem and language | `judge-worker/test/sandbox/isolation.test.ts` "has no network…", "started ahead serve one caller each…"; `effectiveLimits` in `shared/src/languages.ts`, enforced by `limits.test.ts` beside it |
| Opponents see counts, never code | `duels.test.ts` "runs from lobby to replay", "keeps recap and replay closed while the duel runs" |
| Only ranked and rated duels change a rating, races never; a new season pulls ratings to the middle | `ghosts.test.ts`; `duels.test.ts` "is rated once however often it is settled"; `seasonSoftReset` in `shared/src/rating.ts`, `seasons.test.ts` |
| Solutions and replays are open to everyone with an account afterwards | `duels.test.ts` "runs from lobby to replay", "is locked for a player who is duelling on the same problem…" |
| Pastes, time away and second tabs are recorded and decide nothing | `duels.test.ts` "runs from lobby to replay"; `attentionScore` in `backend/src/modules/integrity.ts` is shown beside the replay and used nowhere else |
| Reports are looked at by a person and answered to the sender | `reports.test.ts`. That somebody answers is a promise of the owner, not of the code |
| Which test failed, its time and memory; players never see hidden data | `content.test.ts` "hidden test data" |
| The stress test finds a small failing input | `StressPanel` in `frontend/src/features/ide`; tried by hand in a browser. The tests cover only the request and its place in the queue |
| Free, nothing to buy | there is no payment code or dependency in the repository |
