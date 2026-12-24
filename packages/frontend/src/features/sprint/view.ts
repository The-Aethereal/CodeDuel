import { readLocal, writeLocal } from '../../lib/storage';
import {
  compare, dailySeed, deal, decodeChallenge, encodeChallenge, judge, LIMIT_MS, ROUNDS, score,
  type Attempt, type Challenge, type Round,
} from './engine';

const BEST = 'cd-sprint-daily-v1';
const timeText = (cs: number) => (cs / 100).toFixed(2) + 's';
const arrayText = (a: number[]) => '[' + a.join(', ') + ']';
const summary = (times: number[]) => {
  const { hits, cost } = score(times);
  return `${hits}/${times.length} · ${timeText(cost)}`;
};

// Use native controls so the exact same game can run in a portable, offline file.
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}

function button(text: string, action: () => void, cls = '') {
  const n = el('button', cls, text);
  n.type = 'button';
  n.onclick = action;
  return n;
}

function snippet(code: string) {
  const pane = el('div', 'bs-code');
  const head = el('div', 'bs-file');
  head.append(el('span', '', 'solution.py'), el('span', '', 'Python 3'));
  const pre = el('pre');
  const lines = ['def solve(a):', ...code.split('\n').map((s) => '    ' + s)];
  for (const [index, line] of lines.entries()) {
    const row = el('code');
    const num = el('span', 'bs-ln', String(index + 1));
    num.setAttribute('aria-hidden', 'true');
    row.append(num);
    for (const token of line.split(/(\b(?:def|if|else|in|return|for|break|while|[0-9]+)\b|[a-z_]+(?=\())/g)) {
      const cls = /^\d+$/.test(token) ? 'bs-number'
        : /^(def|if|else|in|return|for|break|while)$/.test(token) ? 'bs-keyword'
        : /^[a-z_]+$/.test(token) ? 'bs-call' : '';
      row.append(cls ? el('span', cls, token) : token);
    }
    pre.append(row, '\n');
  }
  pane.append(head, pre);
  return pane;
}

function explanation(round: Round) {
  const [a, expected, actual] = round.choices[round.answer]!;
  const node = el('div', 'bs-explain');
  const row = el('p', 'bs-output');
  row.append(el('code', '', arrayText(a)), ' returned ', el('b', 'bs-red', String(actual)),
    ' instead of ', el('b', 'bs-green', String(expected)), '.');
  node.append(row, el('p', '', round.fix));
  return node;
}

type Mode = 'daily' | 'practice' | 'challenge';

export function mountSprint(root: HTMLElement) {
  let mode: Mode = 'daily';
  let seed = dailySeed();
  let opponent: Challenge | null = null;
  let rounds: Round[] = [];
  let attempts: Attempt[] = [];
  let timer: number | undefined;
  let choose: ((i: number) => void) | null = null;
  let next: (() => void) | null = null;
  const times = () => attempts.map((a) => a.time);
  const best = (day: number) => {
    const last = decodeChallenge(readLocal(BEST));
    return last?.seed === day ? last : null;
  };

  function show(screen: HTMLElement, focus = true) {
    window.clearInterval(timer);
    next = choose = null;
    root.replaceChildren(screen);
    if (focus) {
      const title = screen.querySelector('h1')!;
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
      root.scrollIntoView({ block: 'start' });
    }
  }

  function start(kind: Mode, rival: Challenge | null = null) {
    mode = kind;
    opponent = rival;
    seed = rival?.seed ?? (kind === 'daily' ? dailySeed() : Math.floor(Math.random() * 2 ** 32));
    rounds = deal(seed);
    attempts = [];
    play();
  }

  function home(challenge: Challenge | null = null, first = false) {
    const page = el('div', 'bs-home');
    const hero = el('div', 'bs-hero');
    const copy = el('div', 'bs-intro');
    const art = el('div', 'bs-art');
    art.setAttribute('aria-hidden', 'true');
    art.append(el('div', 'bs-scan'));
    const title = el('h1', '', 'Bug ');
    title.append(el('span', '', 'Sprint'));
    const today = dailySeed();
    const last = best(today);
    copy.append(
      el('div', 'bs-kicker', challenge ? 'Friend challenge' : 'CodeDuel  /  Warm-up'),
      title,
      el('p', '', 'Four inputs. One breaks the code. Find it before the clock runs out.'),
    );
    const actions = el('div', 'bs-actions');
    if (challenge) {
      copy.append(el('p', 'bs-rival', 'Score to beat  ·  ' + summary(challenge.times)));
      actions.append(button('Play challenge →', () => start('challenge', challenge), 'bs-primary'),
        button('Back to daily', () => home()));
    } else {
      actions.append(button(last ? 'Retry daily sprint →' : 'Start daily sprint →', () => start('daily'), 'bs-primary'),
        button('Untimed practice', () => start('practice')));
    }
    copy.append(actions);
    hero.append(copy, art);
    const rules = el('dl', 'bs-rules');
    for (const [label, value] of [
      ['Rounds', '05'], ['Per round', '30 sec'], ['Language', 'Python 3'],
      [challenge ? 'Opponent' : 'Daily best', challenge ? summary(challenge.times) : last ? summary(last.times) : '— / 5'],
    ] as const) {
      const cell = el('div');
      cell.append(el('dt', '', label), el('dd', '', value));
      rules.append(cell);
    }
    page.append(hero, rules);
    const info = el('div', 'bs-info');
    info.append(el('h2', '', 'How to win'), el('p', '', 'Each correct pick earns one point. Lower time wins a tie. A miss costs 30 seconds. The clock stops while you read the fix.'));
    if (!challenge) {
      const form = el('form', 'bs-join');
      const field = el('input');
      field.placeholder = 'Paste a challenge code';
      field.setAttribute('aria-label', 'Challenge code');
      field.maxLength = 40;
      field.autocomplete = 'off';
      field.spellcheck = false;
      const submit = el('button', '', 'Join');
      submit.type = 'submit';
      const error = el('p', 'bs-red');
      error.setAttribute('role', 'alert');
      form.append(field, submit, error);
      form.onsubmit = (e) => {
        e.preventDefault();
        const parsed = decodeChallenge(field.value);
        if (parsed) home(parsed);
        else error.textContent = 'Check the code. It should start with b1- and contain five round times.';
      };
      info.append(el('h2', '', 'Play a friend'), el('p', '', 'Finish a daily sprint to share your run, or enter a friend’s code to race the same inputs.'), form);
      if (first && new URLSearchParams(location.search).has('challenge')) error.textContent = 'That challenge link is invalid. You can still play today’s sprint.';
    }
    page.append(info);
    const date = new Date().toISOString().slice(0, 10);
    page.append(el('p', 'bs-note', challenge ? 'Friendly match · Unrated' : `${date} UTC · Daily best stays on this device · Unrated`));
    show(page, !first);
  }

  function play() {
    const i = attempts.length;
    const round = rounds[i]!;
    const timed = mode !== 'practice';
    const page = el('div', 'bs-play');
    const top = el('div', 'bs-top');
    const title = el('h1', '', 'Bug Sprint');
    const clock = el('span', 'bs-clock', timed ? '30.0s' : 'Untimed');
    clock.setAttribute('role', 'timer');
    top.append(title, el('span', 'bs-kicker', `Round 0${i + 1} / 05`), clock);
    const meter = el('div', 'bs-meter');
    const fill = el('div');
    if (timed) meter.append(fill);
    const body = el('div', 'bs-body');
    const task = el('section');
    task.append(el('h2', '', round.title), el('p', '', round.task), snippet(round.code));
    const choices = el('section', 'bs-choices');
    choices.append(el('h2', '', 'Which input breaks it?'), el('p', '', 'Select a list or press 1–4.'));
    const grid = el('div', 'bs-grid');
    const buttons = round.choices.map(([a], n) => {
      const b = button('', () => choose?.(n), 'bs-choice');
      b.append(el('kbd', '', String(n + 1)), el('code', '', arrayText(a)));
      grid.append(b);
      return b;
    });
    choices.append(grid);
    body.append(task, choices);
    const status = el('div', 'bs-status');
    status.append(el('span', '', `You  ·  ${score(times()).hits}/5`));
    const rival = el('span', 'bs-rival', 'Friend  ·  thinking');
    const target = opponent?.times[i];
    if (opponent) status.append(rival);
    const feedback = el('div', 'bs-feedback');
    const exit = button('Exit sprint', () => home(), 'bs-exit');
    page.append(top, meter, body, status, feedback, exit);
    show(page);

    const started = performance.now();
    function finish(pick: number | null) {
      if (!choose) return;
      choose = null;
      window.clearInterval(timer);
      const result = judge(round, pick, performance.now() - started, timed);
      attempts.push(result);
      const hit = result.pick === round.answer;
      clock.classList.toggle('bs-red', !hit && timed);
      if (timed) clock.textContent = hit ? timeText(result.time) : '+30s';
      fill.style.transform = `scaleX(${1 - result.time * 10 / LIMIT_MS})`;
      buttons.forEach((b, n) => {
        b.disabled = true;
        if (n === round.answer) b.classList.add('bs-correct');
        else if (n === result.pick) b.classList.add('bs-wrong');
        if (n === result.pick) b.append(el('small', '', 'Your pick'));
        else if (n === round.answer) b.append(el('small', '', 'Breaks it'));
      });
      status.firstElementChild!.textContent = `You  ·  ${score(times()).hits}/5`;
      if (opponent) rival.textContent = 'Friend  ·  ' + summary(opponent.times.slice(0, i + 1));
      const heading = el('h2', hit ? 'bs-green' : 'bs-red',
        hit ? 'Bug caught' : result.pick === null ? 'Time’s up' : 'That input works');
      heading.tabIndex = -1;
      next = attempts.length === ROUNDS ? results : play;
      const proceed = button(attempts.length === ROUNDS ? 'See results →' : 'Next round →', next, 'bs-primary');
      feedback.append(heading, explanation(round), proceed);
      heading.focus({ preventScroll: true });
      proceed.scrollIntoView({ block: 'nearest' });
    }
    choose = finish;
    if (timed) {
      const tick = () => {
        const remaining = LIMIT_MS - (performance.now() - started);
        if (remaining <= 0) return finish(null);
        if (target !== undefined && LIMIT_MS - remaining >= target * 10) {
          rival.textContent = 'Friend caught it in ' + timeText(target);
        }
        clock.textContent = (Math.ceil(remaining / 100) / 10).toFixed(1) + 's';
        clock.classList.toggle('bs-red', remaining < 5000);
        fill.style.transform = `scaleX(${remaining / LIMIT_MS})`;
      };
      timer = window.setInterval(tick, 50);
    }
  }

  function results() {
    const run = times();
    const { hits, cost } = score(run);
    const timed = mode !== 'practice';
    const code = encodeChallenge({ seed, times: run });
    const previous = best(seed);
    let label = hits === ROUNDS ? 'Perfect round' : 'Sprint complete';
    if (opponent) {
      const delta = compare(run, opponent.times);
      label = delta > 0 ? 'You won' : delta < 0 ? 'Your friend won' : 'A draw';
    } else if (mode === 'daily' && (!previous || compare(run, previous.times) > 0)) {
      writeLocal(BEST, code);
      if (previous) label = 'New daily best';
    }
    const page = el('div', 'bs-results');
    page.append(el('div', 'bs-kicker', 'Bug Sprint  /  Results'), el('h1', '', label),
      el('p', 'bs-total', `${hits}/5 bugs caught` + (timed ? ` · ${timeText(cost)}` : '')));
    if (opponent) page.append(el('p', 'bs-rival', 'Friend  ·  ' + summary(opponent.times)));
    if (timed) page.append(el('p', '', 'Each miss or timeout counts as 30 seconds.'));
    if (timed) {
      const box = el('div', 'bs-share');
      const field = el('input');
      const isWeb = location.protocol === 'https:' || location.protocol === 'http:';
      const url = new URL(location.href);
      url.search = '';
      url.hash = '';
      url.searchParams.set('challenge', code);
      field.readOnly = true;
      field.value = code;
      field.setAttribute('aria-label', 'Your challenge code');
      field.onclick = () => field.select();
      const msg = el('p');
      msg.setAttribute('role', 'status');
      const copy = button(isWeb ? 'Copy challenge link' : 'Copy challenge code', async () => {
        try {
          await navigator.clipboard.writeText(isWeb ? url.href : code);
          msg.textContent = isWeb ? 'Challenge link copied.' : 'Challenge code copied.';
        } catch {
          field.focus();
          field.select();
          msg.textContent = 'Copy the selected code to challenge a friend.';
        }
      });
      box.append(field, copy, msg);
      page.append(el('h2', '', 'Challenge a friend'), box);
    }
    const actions = el('div', 'bs-actions');
    actions.append(button(mode === 'practice' ? 'New practice set' : 'Play again', () => start(mode, opponent), 'bs-primary'),
      button('Back to start', () => home()));
    page.append(actions, el('h2', '', 'Round review'));
    attempts.forEach(({ pick, time }, i) => {
      const r = rounds[i]!;
      const hit = pick === r.answer;
      const row = el('details');
      const head = el('summary');
      head.append(el('span', hit ? 'bs-green' : 'bs-red', hit ? '✓' : '×'),
        el('span', '', r.title), el('span', '', pick === null ? 'Timeout' : hit ? timed ? timeText(time) : 'Correct' : 'Miss'));
      row.append(head, el('p', '', r.task), snippet(r.code));
      if (pick !== null) row.append(el('p', '', 'Your pick was ' + arrayText(r.choices[pick]![0]) + '.'));
      if (opponent) {
        const other = opponent.times[i]!;
        row.append(el('p', 'bs-rival', 'Friend  ·  ' + (score([other]).hits ? timeText(other) : 'Miss')));
      }
      row.append(explanation(r));
      page.append(row);
    });
    show(page);
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing) return;
    if (document.querySelector('dialog[open]') || !root.contains(document.activeElement)) return;
    if (choose && /^[1-4]$/.test(e.key)) {
      e.preventDefault();
      choose(Number(e.key) - 1);
    } else if (next && e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      next();
    }
  };
  const query = new URLSearchParams(location.search);
  home(decodeChallenge(query.get('challenge')), true);
  root.addEventListener('keydown', onKey);
  return () => {
    window.clearInterval(timer);
    root.removeEventListener('keydown', onKey);
    choose = next = null;
    root.replaceChildren();
  };
}
