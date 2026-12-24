# CodeDuel redesign: working record

Branch `design/theme-lab`. Nothing in `packages/` has been changed.

## Run the theme lab

From the repository root, after `npm install`:

    node node_modules/vite/bin/vite.js design/theme-lab

Then open http://localhost:5180. Keys `1` to `6` switch theme, `n` opens the notes. No API is needed.

The lab imports the real piste, formatting, tier, matchmaking and room-code logic. Players, ratings and problems
come from the seed data; live duels, queue sizes and the course of the two bouts are staged.

- `src/base.css`: structure, written only against semantic tokens
- `src/themes/<id>.css`: one theme each, tokens plus its material treatment
- `src/dossier.ts`: notes, ranking and recommendation

## What the investigation found

Keep: the piste, "you are always on the left", the accent always meaning you, verdicts that never rely on
colour alone, the copy, the keyboard shortcuts, the tier marks, the clock synchronised with the server.

Change:

1. Nothing leads. Almost everything is 13 or 14 px between identical hairlines.
2. The duel clock, the most urgent number in the product, is 20 px in a corner.
3. The piste is a thin accessory. It should be the horizon every duel screen hangs from.
4. The recap draws the same chart twice, once static and once above the replay. One chart can be both.
5. The arena is mostly empty, and the widening rating range is visible only after joining the queue.
6. On phones the main sections hide behind a menu button.

## Decisions carried by every theme

- The two blades stand on the edge of the last test passed, so the picture is the score.
- Scores and clock sit together in the centre of the duel header, the piste runs edge to edge below.
- The recap's timeline is the replay control: drag it and the score, strip and both editors follow.
- The matchmaking range is drawn on the ladder's real scale before you queue.
- Phones get a bottom bar, and Run and Submit within reach of the thumb.

## Route and component inventory for the full redesign

| Route | Screen | State |
|---|---|---|
| `/` | Home | prototyped |
| `/login`, `/signup`, `/oauth`, `/oauth/username` | Sign in, sign up, provider return, pick a name | to do |
| `/problems` | Problem list, filters, daily problem | to do |
| `/problems/[slug]` | Workspace: statement, editorial, submissions, editor, samples, custom, stress | layout prototyped in the duel room |
| `/duels` | Arena: queue, live duels, join, lobby, resume banner | prototyped |
| `/duels/[code]` | Lobby, countdown, live duel, spectating, result | live duel and win prototyped |
| `/duels/[code]/recap` | Recap and replay | prototyped |
| `/leaderboard` | Ladder, seasons | table prototyped in the arena |
| `/u/[username]` | Profile: rating chart, heatmap, tags, duels, achievements | to do |
| `/settings` | Account, sign-in methods, editor, theme picker | to do |
| `/admin`, `/admin/problems`, `/admin/problems/new`, `/admin/problems/[id]`, `/admin/users`, `/admin/integrity` | Operations | to do |
| `not-found`, `error`, `global-error` | Recovery | to do |
| Open Graph images, app icon | Social and install surfaces | to do |

Shared: top bar, activity indicator, user menu, command palette, shortcut sheet, dialogs, toasts, tips, tabs,
pagination, fields, switch, segmented control, copy button, skeleton, empty and error states, Monaco theme,
Markdown and KaTeX, diff view, rating chart, heatmap, hourly chart, timeline, replay player, recording notice.

## Status

- [x] Investigation, six directions, working previews
- [ ] Owner picks or refines the directions
- [ ] Tokens, theme picker, then the inventory above

Fonts in `public/fonts` are Latin subsets from Fontsource, all under the SIL Open Font License. Only the chosen
themes' fonts should move into the product, each with its licence.
