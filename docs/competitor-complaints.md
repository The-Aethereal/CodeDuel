# What people complain about elsewhere, and how CodeDuel stands

Low ratings and complaints about other practice and duelling sites, read on 29 December 2026. The aim is to not repeat their
mistakes. None of this goes on the site: it names nobody and quotes nobody.

**How much to trust it.** Complaints show what hurts, not how often. The counts are how many people said it on the pages
read. Trustpilot and the CodinGame forum refuse scripts, so open their links in a browser. The Codeforces posts and G2
could not be read at all; what is said of Codeforces comes from the owner's own reading. No public complaints were found
about NeetCode Versus, AlgoArena, CPDuel or CodePvP, and only one review, a good one, about Codewars on Trustpilot.

## Duels

| Complaint | Where | CodeDuel | Evidence |
|---|---|---|---|
| Nobody online to play | [Codeforces duel site][cf], [CodinGame][clash] | **Solved.** Race a recording, or the clock | `server-kit/src/ghosts.ts`, `ghosts.test.ts` |
| Opponents are bots, which fill rooms and distort ratings; people want to switch them off | [CodinGame][bots], [2023][autobots], [2018][old] | **Solved.** No bots. Recordings are labelled, chosen by the player and never rated | `fairplay.test.ts`, `ghosts.test.ts` |
| Problems they had already solved; few problems, won by memory | [Codeforces][cf], [CodinGame 2018][old] | **Solved** while unsolved problems are left. 301 problems now | `pickProblem`, `fairplay.test.ts` |
| Very fast solves with hidden code, which nobody can check (about 12 people) | [CodinGame][cheaters], [ranking][ranking] | **Solved.** Code and replays are open to every player afterwards | `duels.test.ts` "runs from lobby to replay" |
| Cheating with AI: no way to report, or no answer | [CodinGame][transparency], [LeetCode][lc-ai] | **Solved here:** report from the recap, with an answer. **Not solvable:** a second device cannot be seen, and the fairness page says so | `reports.test.ts` |
| Rankings gamed with new or second accounts | [CodinGame][ranking] | **Partly.** Three rated duels a day per pair; new players carry a "?" until their rating is certain. One person can still have several accounts | `ratedAllowed`, `fairplay.test.ts`, `PROVISIONAL_RD` |
| Names that imitate system accounts or others | [CodinGame][ranking] | **Partly.** Official-looking names are refused since this change. A name that resembles another player's can be reported | `usernameSchema`, `shared/test/reports.test.ts` |
| Someone joins and does nothing | [CodinGame][ranking] | **Solved** when they leave: the win can be claimed after 90 seconds. Someone who stays and does nothing can be reported | `claimDuel`, `duels.test.ts` "can be claimed…" |

## Judging and statements

| Complaint | Where | CodeDuel | Evidence |
|---|---|---|---|
| A hidden test fails and there is no way to find out why | [HackerRank][hr], [Blind][blind] | **Solved in practice:** the stress test finds a small failing input, and a wrong answer now points to it | `workspace.tsx`, `StressPanel` |
| Unclear or wrong statements; a solution that fails the samples gets full marks | [HackerRank][hr], [CodinGame 2018][old], [Blind][blind] | **At risk.** A reviewer has read about 30 of 301 statements. Every problem now has a report button, and samples are judged as well | `ReportButton` in `statement.tsx`, `reports.test.ts` |
| Difficulty labels that do not agree | [Codewars 2018][hn] | **Unknown.** Labels were set by the author. Solve rates per problem will tell once there are players | |
| The wrong time on the clock | [CodeSignal][cs] | **Solved.** The server keeps the clock, and the browser corrects its own | `clock.test.ts` |

## The editor

| Complaint | Where | CodeDuel | Evidence |
|---|---|---|---|
| Lost code after a crash or reload (about 6 people) | [CodeSignal][cs], [HackerRank][hr] | **Solved in one browser.** Saved while typing. Not carried to another device | `use-drafts.ts`; `browser-tests/practice.spec.ts` kills the page while typing |
| Code erased by changing the language | [Codebattle][cb-lang] | **Solved.** One draft per language | `drafts.ts` |
| Broken layout on phones | [Codebattle][cb-phone] | **Solved** for the main screens at 390 px | `browser-tests/phone.spec.ts` |
| Pages that take 20 to 40 seconds | [CodeSignal][cs] | **Solved** at 200 people online: 95 % of requests under 0.1 s on the test machine | `docs/improvement-plan.md`, PR 2 |

## Trust

| Complaint | Where | CodeDuel | Evidence |
|---|---|---|---|
| Surprise renewals (about 14), refused refunds (about 10) | [LeetCode][lc] | **Does not apply.** Free, nothing to buy | |
| Support does not answer (about 18) | [LeetCode][lc], [HackerRank][hr], [CodeSignal][cs] | **Depends on the owner.** There is a contact address and there are reports with answers. Somebody has to write them | `contact-line.tsx`, `reports.ts` |
| Mail after unsubscribing | [LeetCode][lc] | **Solved.** The only mail is the password link someone asks for | `account.ts` |
| Fear of being flagged for a paste or a reload; identity papers demanded | [CodeSignal][cs], [HackerRank][hr] | **Solved.** Signals decide nothing, the page says what is recorded, and no papers are asked for | `attentionScore`, `recording-notice.tsx` |
| Beginners do not know where to start | [freeCodeCamp on Codewars][fcc] | **Solved** by the four first steps | `start.test.ts` |

[cf]: https://codeforces.com/blog/entry/147260
[clash]: https://www.codingame.com/blog/clash-of-code-time-has-come-for-clash/
[bots]: https://forum.codingame.com/t/clash-of-code-official-bots/208565
[autobots]: https://forum.codingame.com/t/autobots-are-ruining-multiplayer/202317
[old]: https://forum.codingame.com/t/22183
[cheaters]: https://forum.codingame.com/t/about-cheaters-in-coc/200332
[ranking]: https://forum.codingame.com/t/clash-of-code-ranking-influence/208173
[transparency]: https://forum.codingame.com/t/clash-of-code-ai-cheaters-are-being-handled-but-the-process-needs-transparency/207905
[lc-ai]: https://leetcode.com/discuss/post/5384582/its-official-leetcode-dont-care-about-ch-ff46/
[hr]: https://no.trustpilot.com/review/hackerrank.com
[blind]: https://www.teamblind.com/post/does-anyone-think-hackerrank-is-actually-good-moxjvbba
[hn]: https://hackernoon.com/i-wrote-a-codewars-puzzle-and-it-was-a-disappointing-experience-d0126d5c1c76
[cs]: https://ca.trustpilot.com/review/codesignal.com
[cb-lang]: https://github.com/hexlet-codebattle/codebattle/issues/2383
[cb-phone]: https://github.com/hexlet-codebattle/codebattle/issues/2381
[lc]: https://au.trustpilot.com/review/leetcode.com
[fcc]: https://forum.freecodecamp.org/t/codewars-is-cool/7411
