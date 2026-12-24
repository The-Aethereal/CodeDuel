/**
 * The only place shortcuts are declared. The key handler, tooltips, the "?" sheet and the settings
 * page all read from here, so what is shown is always what works.
 *
 * Grammar: `mod+shift+k` is a chord (`mod` is Cmd on Apple platforms, Ctrl elsewhere),
 * `g p` is a sequence.
 */
export const SHORTCUTS = {
  palette: { keys: 'mod+k', label: 'Open the command palette', group: 'Anywhere' },
  help: { keys: '?', label: 'Show keyboard shortcuts', group: 'Anywhere' },
  theme: { keys: 't', label: 'Switch between dark and light', group: 'Anywhere' },
  goHome: { keys: 'g h', label: 'Go to the home page', group: 'Go to' },
  goProblems: { keys: 'g p', label: 'Go to problems', group: 'Go to' },
  goDuels: { keys: 'g d', label: 'Go to the arena', group: 'Go to' },
  goSprint: { keys: 'g b', label: 'Play Bug Sprint', group: 'Go to' },
  goLeaderboard: { keys: 'g l', label: 'Go to the leaderboard', group: 'Go to' },
  goProfile: { keys: 'g u', label: 'Go to your profile', group: 'Go to' },
  goSettings: { keys: 'g s', label: 'Go to settings', group: 'Go to' },
  goAdmin: { keys: 'g a', label: 'Go to admin', group: 'Go to' },
  listNext: { keys: 'j', label: 'Next row', group: 'Lists' },
  listPrev: { keys: 'k', label: 'Previous row', group: 'Lists' },
  listOpen: { keys: 'enter', label: 'Open the selected row', group: 'Lists' },
  listSearch: { keys: '/', label: 'Search the list', group: 'Lists' },
  run: { keys: "mod+'", label: 'Run the samples', group: 'Editor' },
  submit: { keys: 'mod+enter', label: 'Submit', group: 'Editor' },
  paneProblem: { keys: 'alt+1', label: 'Focus the problem', group: 'Editor' },
  paneCode: { keys: 'alt+2', label: 'Focus the editor', group: 'Editor' },
  paneResults: { keys: 'alt+3', label: 'Focus the results', group: 'Editor' },
  duelCopy: { keys: 'c', label: 'Copy the invite link', group: 'Duel lobby' },
  duelStart: { keys: 's', label: 'Start the duel (host)', group: 'Duel lobby' },
  replayToggle: { keys: 'space', label: 'Play or pause', group: 'Replay' },
  replayBack: { keys: 'left', label: 'Back 5 seconds', group: 'Replay' },
  replayForward: { keys: 'right', label: 'Forward 5 seconds', group: 'Replay' },
  replayPrevEvent: { keys: '[', label: 'Previous verdict', group: 'Replay' },
  replayNextEvent: { keys: ']', label: 'Next verdict', group: 'Replay' },
  replayFaster: { keys: '.', label: 'Play faster', group: 'Replay' },
  replaySlower: { keys: ',', label: 'Play slower', group: 'Replay' },
} as const satisfies Record<string, { keys: string; label: string; group: string }>;

export type ShortcutId = keyof typeof SHORTCUTS;

export interface KeyLike {
  key: string;
  code?: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}
const NAMED: Record<string, string> = { ' ': 'space', arrowleft: 'left', arrowright: 'right', arrowup: 'up', arrowdown: 'down', escape: 'esc' };

/** Does this key press satisfy one chord? */
export function matchChord(chord: string, e: KeyLike, mac: boolean): boolean {
  const parts = chord.toLowerCase().split('+');
  const want = parts.at(-1)!;
  const mods = new Set(parts.slice(0, -1));
  const mod = mac ? e.metaKey : e.ctrlKey;
  const other = mac ? e.ctrlKey : e.metaKey;
  if (other || mod !== mods.has('mod') || e.altKey !== mods.has('alt')) return false;
  const raw = e.key.toLowerCase();
  let key = NAMED[raw] ?? raw;
  // Option+1 types an inverted exclamation mark on a Mac; the physical key is what we mean.
  if (e.altKey && e.code?.startsWith('Digit')) key = e.code.slice(5);
  if (key !== want) return false;
  // Whether "?" or "[" needs Shift depends on the keyboard layout, so only letters and named keys care.
  const shiftMatters = want.length > 1 || /[a-z]/.test(want);
  return !shiftMatters || e.shiftKey === mods.has('shift');
}

export type SequenceResult = { status: 'match' | 'partial' | 'none'; id?: ShortcutId };

/** Matches the latest key press against active shortcuts given the chords already typed. */
export function matchShortcut(active: readonly ShortcutId[], pending: readonly string[], e: KeyLike, mac: boolean): SequenceResult & { pending: string[] } {
  let partial: string[] | null = null;
  for (const id of active) {
    const seq = SHORTCUTS[id].keys.split(' ');
    if (seq.length <= pending.length || pending.some((p, i) => p !== seq[i])) continue;
    if (!matchChord(seq[pending.length]!, e, mac)) continue;
    if (seq.length === pending.length + 1) return { status: 'match', id, pending: [] };
    partial = seq.slice(0, pending.length + 1);
  }
  if (partial) return { status: 'partial', pending: partial };
  // "g" then an unrelated key: that key may still start something of its own.
  return pending.length > 0 ? matchShortcut(active, [], e, mac) : { status: 'none', pending: [] };
}

const GLYPHS: Record<string, [mac: string, other: string]> = {
  mod: ['\u2318', 'Ctrl'],
  alt: ['\u2325', 'Alt'],
  shift: ['\u21e7', 'Shift'],
  enter: ['\u21b5', 'Enter'],
  esc: ['esc', 'Esc'],
  space: ['Space', 'Space'],
  left: ['\u2190', '\u2190'],
  right: ['\u2192', '\u2192'],
};
/** `[["Ctrl","K"]]` for a chord, one entry per step for a sequence. */
export const displayKeys = (keys: string, mac: boolean): string[][] =>
  keys.split(' ').map((chord) => chord.split('+').map((k) => GLYPHS[k]?.[mac ? 0 : 1] ?? k.toUpperCase()));
