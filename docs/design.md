# Design system

CodeDuel has one structure and six themes. A theme changes colour, type, shape, material and motion. It never
changes what a screen contains or how it works, so nothing is written twice.

## Ideas every theme keeps

- **The strip.** One cell per test. You fill it from the left, your opponent from the right. It runs edge to
  edge under the duel header and is the one element that makes a screenshot recognisable.
- **The blades.** Each tip stands on the edge of the last test passed. The picture is the score.
- **The accent is you.** `--you` marks your side and your next action, and nothing else. `--opp` is the other
  player. `--pass`, `--fail` and `--slow` belong to verdicts.
- **Never colour alone.** The two sides also differ in lightness or pattern, verdicts carry a word or a shape.
- **The clock leads.** During a duel it is the largest thing on screen.
- **Nothing invented.** No made-up activity or numbers. A quiet site says so.

## Where things are

| File | What it holds |
|---|---|
| `src/lib/themes.ts` | The list of themes, what "match my system" means, how a saved choice is read |
| `src/lib/theme-script.ts` | Inline script that sets the theme before the first paint and preloads its fonts |
| `src/styles/tokens.css` | Defaults for shape, rhythm, type scale and motion |
| `src/styles/themes/*.css` | One theme each: its tokens, then its material |
| `src/styles/shared.css`, `overlays.css` | Controls, the strip, blades, tables, dialogs, menus, toasts |
| `src/styles/screens/*.css` | Layout of one area of the product |
| `src/app/globals.css` | Imports, and the Tailwind utilities that read the same tokens |

Everything above sits in Tailwind's `components` layer, so a utility on an element always wins.

## Adding a theme

1. Copy the file in `src/styles/themes` that is closest and rename its `data-theme`.
2. Import it in `globals.css` and add a line to `themes.ts`. TypeScript lists what is missing.
3. Put its typefaces in `public/fonts` with a face in `styles/fonts.css`, and their licence in `LICENSE.txt`.
4. Run `npm test -w frontend`. It checks that every required token is set, that text reaches 4.5:1 on all three
   surfaces, that the inline script agrees with the app, and that the preloaded files exist.

The picker, the command palette and the editor pick it up from there.

## Rules for components

- Use tokens, never a colour value, outside a theme file.
- `--you` and `--opp` are for fills and strokes. As text use `--you-ink` and `--opp-ink`, which is what
  `text-you` and `text-opp` give.
- `--line` separates, `--line-strong` and `--control` outline things you can use.
- Text is never smaller than 12 px.
- A theme that needs a special case for one screen gets it in that screen's file, under its own selector.
- Preview cards carry their own `data-theme`. They use the `.theme-*` classes, because rules such as
  `[data-theme='enamel'] .btn` would also match a button inside another theme's card.
