import { EPEE_ART } from '../../components/epee-art';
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
  return `${hits}/${times.length} in ${timeText(cost)}`;
};

// Use native controls so the exact same game can run in a portable, offline file.
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}

type Look = { variant?: 'primary' | 'secondary' | 'ghost'; size?: 'sm' | 'md' | 'lg' };
/** The same markup as the site's Button, so every theme's keys work here too. */
function button(text: string, action: (() => void) | null, { variant = 'secondary', size = 'md' }: Look = {}) {
  const n = el('button', 'btn');
  n.type = action ? 'button' : 'submit';
  n.dataset.variant = variant;
  n.dataset.size = size;
  const face = el('span', 'btn-face');
  face.append(el('span', 'btn-label', text));
  n.append(face);
  n.onclick = action;
  return n;
}

/** Characters in boxes of their own, as in the site's Digits. Only those that change are replaced. */
function digits(value: string) {
  const node = el('span', 'digits');
  const label = el('span', 'sr-only');
  node.append(label);
  const set = (next: string) => {
    if (label.textContent === next) return;
    const same = node.childElementCount - 1 === next.length;
    if (!same) node.replaceChildren(label);
    [...next].forEach((c, k) => {
      const old = node.children[k + 1] as HTMLElement | undefined;
      if (old && old.textContent === c) return;
      const box = old ?? el('span');
      box.setAttribute('aria-hidden', 'true');
      if (/\D/.test(c)) box.dataset.sep = '';
      else delete box.dataset.sep;
      box.replaceChildren(el('span', 'digit', c));
      if (!old) node.append(box);
    });
    label.textContent = next;
  };
  set(value);
  return { node, set };
}
const two = (n: number) => String(n).padStart(2, '0');

/** Five rounds on one strip: bugs you caught from the left, the other side's from the right. */
function strip(size: string, left: number, right: number, names: [string, string], numbered = false) {
  const node = el('div', 'piste');
  node.dataset.size = size;
  node.setAttribute('role', 'img');
  const cells = el('div', 'piste-cells');
  cells.append(...Array.from({ length: ROUNDS }, () => el('span', 'cell')));
  node.append(cells);
  if (numbered) {
    const scale = el('div', 'piste-scale');
    scale.setAttribute('aria-hidden', 'true');
    scale.append(...Array.from({ length: ROUNDS }, (_, k) => el('span', '', String(k + 1))));
    node.append(scale);
  }
  const set = (l: number, r: number) => {
    node.setAttribute('aria-label', `${names[0]} ${l} of ${ROUNDS}, ${names[1]} ${r} of ${ROUNDS}`);
    [...cells.children].forEach((c, k) => {
      c.toggleAttribute('data-l', k < l);
      c.toggleAttribute('data-r', k >= ROUNDS - r);
    });
  };
  set(left, right);
  return { node, set };
}

function epee(side: 'you' | 'opp', reach: number) {
  const track = el('div', 'epee-track');
  track.dataset.side = side;
  track.style.setProperty('--reach', String(reach));
  track.innerHTML = `<svg class="epee" viewBox="0 0 640 124">${EPEE_ART}</svg>`;
  return track;
}

/** Half a bug on a 14 by 32 grid; the other half is its mirror image. */
const BUG_HALF =
  '<path class="bug-limb" d="M6 2h2v2H6zM8 4h2v2H8zM2 8h2v3H2zM4 11h4v2H4zM0 16h7v2H0zM5 21h3v2H5zM3 23h2v3H3z"/>' +
  '<path class="bug-body" d="M8 12V9h2V6h4v21h-4v-2H8v-3H6v-9h2z"/>' +
  '<path class="bug-shade" d="M9 10h5v7H8v-6h1zM13 19h1v8h-1z"/>' +
  '<path class="bug-eye" d="M10 12h2v3h-2z"/><path class="bug-spot" d="M9 19h2v2H9zM11 23h1v1h-1z"/>';
function bug(caught: number) {
  const node = el('div', 'bug');
  // It holds what is left of the strip, and lies on its back once there is nothing left to hold.
  node.style.setProperty('--at', String(caught === ROUNDS ? 0.9 : (caught / ROUNDS + 1) / 2));
  node.toggleAttribute('data-caught', caught === ROUNDS);
  node.innerHTML = `<svg viewBox="0 0 28 28" shape-rendering="crispEdges">${BUG_HALF}<g transform="translate(28 0) scale(-1 1)">${BUG_HALF}</g></svg>`;
  return node;
}

/** The home page's stage with other actors: you against the bugs, or against a friend's run. */
function stage(yours: number, rival: { name: string; hits: number; armed: boolean }, resting: boolean, foot: string) {
  const node = el('div', 'stage');
  node.style.setProperty('--l', String(yours / ROUNDS));
  node.style.setProperty('--r', String(rival.hits / ROUNDS));
  for (const side of ['disc disc-you', 'disc disc-opp']) {
    const disc = el('i', side);
    disc.setAttribute('aria-hidden', 'true');
    node.append(disc);
  }
  for (const [side, name, hits] of [['you', 'You', yours], ['opp', rival.name, rival.hits]] as const) {
    const tally = el('div', 'tally');
    tally.dataset.side = side;
    const num = digits(two(hits)).node;
    num.classList.add('tally-num');
    tally.append(el('span', 'tally-name', name), num, el('span', 'tally-of', `of ${ROUNDS}`));
    node.append(tally);
  }
  const scene = el('div', 'engagement');
  const lane = el('div', 'lane');
  lane.setAttribute('aria-hidden', 'true');
  lane.append(epee('you', resting ? 0.36 : yours / ROUNDS));
  lane.append(rival.armed ? epee('opp', rival.hits / ROUNDS) : bug(yours));
  scene.append(lane, strip('xl', yours, rival.hits, ['You', rival.name], true).node);
  const line = el('div', 'stage-foot');
  line.append(el('p', '', foot));
  node.append(scene, line);
  return node;
}

function snippet(code: string) {
  const pane = el('div', 'pane sprint-code');
  const head = el('div', 'pane-bar');
  head.append(el('span', 'name', 'solution.py'), el('span', 'spring'), el('span', 'muted', 'Python 3'));
  const pre = el('pre');
  const lines = ['def solve(a):', ...code.split('\n').map((s) => '    ' + s)];
  for (const [index, line] of lines.entries()) {
    const row = el('code');
    const num = el('span', 'sprint-ln', String(index + 1));
    num.setAttribute('aria-hidden', 'true');
    row.append(num);
    for (const token of line.split(/(\b(?:def|if|else|in|return|for|break|while|[0-9]+)\b|[a-z_]+(?=\())/g)) {
      const cls = /^\d+$/.test(token) ? 't-num'
        : /^(def|if|else|in|return|for|break|while)$/.test(token) ? 't-key'
        : /^[a-z_]+$/.test(token) ? 't-fn' : '';
      row.append(cls ? el('span', cls, token) : token);
    }
    pre.append(row, '\n');
  }
  pane.append(head, pre);
  return pane;
}

const verdict = (tone: 'pass' | 'fail', text: string) => {
  const n = el('b', 'verdict', text);
  n.dataset.tone = tone;
  return n;
};

function explanation(round: Round) {
  const [a, expected, actual] = round.choices[round.answer]!;
  const node = el('div', 'sprint-fix');
  const row = el('p');
  row.append(el('code', '', arrayText(a)), ' returned ', verdict('fail', String(actual)),
    ' instead of ', verdict('pass', String(expected)), '.');
  node.append(row, el('p', 'muted', round.fix));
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

  function show(name: 'start' | 'play' | 'results', screen: HTMLElement, focus = true) {
    window.clearInterval(timer);
    next = choose = null;
    root.dataset.screen = name;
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
    const page = el('div', 'home');
    const today = dailySeed();
    const last = best(today);
    const hero = el('section', 'hero');
    const title = el('h1', 'display');
    title.append(el('span', '', 'Bug '), el('span', '', 'Sprint'));
    const side = el('div', 'hero-side');
    side.append(el('p', 'lede', 'Four inputs. One breaks the code. Find it before the clock runs out.'));
    const actions = el('div', 'actions');
    if (challenge) {
      actions.append(button('Play challenge', () => start('challenge', challenge), { variant: 'primary', size: 'lg' }),
        button('Back to daily', () => home(), { size: 'lg' }));
    } else {
      actions.append(button(last ? 'Retry daily sprint' : 'Start daily sprint', () => start('daily'), { variant: 'primary', size: 'lg' }),
        button('Untimed practice', () => start('practice'), { size: 'lg' }));
    }
    side.append(actions);
    const hits = last ? score(last.times).hits : 0;
    hero.append(title, side, challenge
      ? stage(0, { name: 'Friend', hits: score(challenge.times).hits, armed: true }, true, 'Friend challenge. Score to beat: ' + summary(challenge.times))
      : stage(hits, { name: 'Bugs', hits: ROUNDS - hits, armed: false }, !last, last
        ? `Daily best: ${summary(last.times)}. Each cell is one round.`
        : 'Five bugs today, none caught yet. Each cell is one round.'));

    const info = el('section', 'sprint-info');
    const how = el('div');
    how.append(el('h2', 'h2', 'How to win'), el('p', '', 'Each correct pick earns one point. Lower time wins a tie. A miss costs 30 seconds. The clock stops while you read the fix.'));
    const rules = el('dl', 'sprint-rules');
    for (const [label, value] of [['Rounds', '5'], ['Per round', '30 sec'], ['Language', 'Python 3']] as const) {
      const cell = el('div');
      cell.append(el('dt', 'label', label), el('dd', 'num', value));
      rules.append(cell);
    }
    how.append(rules);
    info.append(how);
    if (!challenge) {
      const friend = el('div');
      const form = el('form');
      form.noValidate = true;
      const label = el('label', 'label', 'Challenge code');
      label.htmlFor = 'sprint-code';
      const row = el('div', 'join');
      const field = el('input', 'input num');
      field.id = label.htmlFor;
      field.placeholder = 'Starts with b1-';
      field.maxLength = 40;
      field.autocomplete = 'off';
      field.spellcheck = false;
      const error = el('p', 'error');
      error.id = 'sprint-code-error';
      error.setAttribute('role', 'alert');
      field.setAttribute('aria-describedby', error.id);
      const refuse = (text: string) => {
        error.textContent = text;
        field.toggleAttribute('aria-invalid', !!text);
        if (text) field.setAttribute('aria-invalid', 'true');
      };
      field.oninput = () => refuse('');
      row.append(field, button('Join', null));
      form.append(label, row, error);
      form.onsubmit = (e) => {
        e.preventDefault();
        const parsed = decodeChallenge(field.value);
        if (parsed) home(parsed);
        else refuse('Check the code. It should start with b1- and contain five round times.');
      };
      friend.append(el('h2', 'h2', 'Play a friend'), el('p', '', 'Finish a daily sprint to share your run, or enter a friend\u2019s code to race the same inputs.'), form);
      info.append(friend);
      if (first && new URLSearchParams(location.search).has('challenge')) error.textContent = 'That challenge link is invalid. You can still play today\u2019s sprint.';
    }
    info.append(el('p', 'hint', challenge ? 'Friendly match. Unrated.' : 'New bugs every day at midnight. Your daily best stays on this device. Unrated.'));
    page.append(hero, info);
    show('start', page, !first);
  }

  function play() {
    const i = attempts.length;
    const round = rounds[i]!;
    const timed = mode !== 'practice';
    const rivalName = opponent ? 'Friend' : 'Bugs';
    /** The other side's points after `n` rounds: what your friend had, or the bugs that got away. */
    const against = (n: number) => (opponent ? score(opponent.times.slice(0, n)).hits : n - score(times().slice(0, n)).hits);

    // The duel's own scoreboard, with a bug or a friend's run in the other seat.
    const board = el('section', 'bout');
    board.setAttribute('aria-label', 'Score');
    const seat = (side: 'you' | 'opp', name: string, note: string) => {
      const n = el('div', 'fencer');
      n.dataset.side = side;
      const meta = el('span', 'fencer-meta', note);
      n.append(el('span', 'name', name), meta);
      return { n, meta };
    };
    const points = (side: 'you' | 'opp', value: number) => {
      const n = el('div', 'score');
      n.dataset.side = side;
      const d = digits(two(value));
      n.append(d.node, el('span', 'score-of', `/${ROUNDS}`));
      return { n, set: d.set };
    };
    const you = seat('you', 'You', 'bugs caught');
    const rival = seat('opp', rivalName, opponent ? 'thinking' : 'got away');
    const yours = points('you', score(times()).hits);
    const theirs = points('opp', against(i));
    const clock = el('div', 'clock');
    clock.setAttribute('role', 'timer');
    const face = digits('0:30');
    if (timed) clock.append(face.node);
    else {
      clock.dataset.untimed = '';
      clock.textContent = 'Untimed';
    }
    const cells = strip('lg', score(times()).hits, against(i), ['You', rivalName]);
    board.append(you.n, yours.n, clock, theirs.n, rival.n, cells.node);
    const meter = el('div', 'sprint-meter');
    const fill = el('div');
    if (timed) meter.append(fill);

    const page = el('div');
    const body = el('div', 'sprint-body');
    const task = el('section');
    task.append(el('h1', 'label', `Round ${i + 1} of ${ROUNDS}`), el('h2', 'h1', round.title), el('p', 'sprint-task', round.task), snippet(round.code));
    const choices = el('section');
    choices.append(el('h2', 'h2', 'Which input breaks it?'), el('p', 'hint', 'Select a list or press 1\u20134.'));
    const grid = el('div', 'sprint-choices');
    const buttons = round.choices.map(([a], n) => {
      const b = el('button', 'mode sprint-choice');
      b.type = 'button';
      b.onclick = () => choose?.(n);
      b.append(el('kbd', '', String(n + 1)), el('code', '', arrayText(a)));
      grid.append(b);
      return b;
    });
    const status = el('p', 'sprint-rival');
    status.setAttribute('role', 'status');
    const feedback = el('div', 'sprint-feedback');
    choices.append(grid, status, feedback);
    body.append(task, choices);
    const exit = button('Exit sprint', () => home(), { variant: 'ghost', size: 'sm' });
    const foot = el('div', 'sprint-exit');
    foot.append(exit);
    page.append(board, meter, body, foot);
    show('play', page);

    const target = opponent?.times[i];
    const tell = (text: string) => {
      if (status.textContent !== text) status.textContent = text;
    };
    const started = performance.now();
    function finish(pick: number | null) {
      if (!choose) return;
      choose = null;
      window.clearInterval(timer);
      const result = judge(round, pick, performance.now() - started, timed);
      attempts.push(result);
      const hit = result.pick === round.answer;
      delete clock.dataset.low;
      if (timed) {
        clock.dataset.result = hit ? 'hit' : 'miss';
        clock.textContent = hit ? timeText(result.time) : '+30s';
      }
      fill.style.transform = `scaleX(${1 - result.time * 10 / LIMIT_MS})`;
      buttons.forEach((b, n) => {
        b.disabled = true;
        if (n === round.answer) b.dataset.state = 'breaks';
        else if (n === result.pick) b.dataset.state = 'works';
        if (n === result.pick) b.append(el('small', '', 'Your pick'));
        else if (n === round.answer) b.append(el('small', '', 'Breaks it'));
      });
      yours.set(two(score(times()).hits));
      theirs.set(two(against(i + 1)));
      cells.set(score(times()).hits, against(i + 1));
      if (opponent) {
        rival.meta.textContent = summary(opponent.times.slice(0, i + 1));
        tell('Your friend: ' + summary(opponent.times.slice(0, i + 1)));
      }
      const heading = el('h2', 'outcome-title', hit ? 'Bug caught' : result.pick === null ? 'Time\u2019s up' : 'That input works');
      heading.tabIndex = -1;
      next = attempts.length === ROUNDS ? results : play;
      const proceed = button(attempts.length === ROUNDS ? 'See results' : 'Next round', next, hit ? {} : { variant: 'primary' });
      const banner = el('div', 'outcome');
      banner.dataset.result = hit ? 'win' : 'loss';
      const act = el('div', 'outcome-act');
      act.append(proceed);
      banner.append(heading, act);
      feedback.append(banner, explanation(round));
      heading.focus({ preventScroll: true });
      feedback.scrollIntoView({ block: 'nearest' });
    }
    choose = finish;
    if (timed) {
      const tick = () => {
        const remaining = LIMIT_MS - (performance.now() - started);
        if (remaining <= 0) return finish(null);
        if (target !== undefined && LIMIT_MS - remaining >= target * 10) tell('Your friend caught it in ' + timeText(target));
        face.set('0:' + two(Math.ceil(remaining / 1000)));
        clock.toggleAttribute('data-low', remaining < 5000);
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
    const page = el('div', 'home');
    const top = el('section', 'sprint-result');
    const head = el('div', 'sprint-head');
    const actions = el('div', 'actions');
    // On the site, and only for visitors: the offline game has nowhere to go, and players know the way.
    const visitor = /^https?:$/.test(location.protocol) && !readLocal('cd-signed-in');
    actions.append(button(mode === 'practice' ? 'New practice set' : 'Play again', () => start(mode, opponent), { variant: visitor ? 'secondary' : 'primary' }),
      button('Back to start', () => home()));
    const words = el('div');
    words.append(el('h1', 'display-2', label),
      el('p', 'lede', `${hits} of ${ROUNDS} bugs caught` + (timed ? ` in ${timeText(cost)}. Each miss or timeout counts as 30 seconds.` : '.')));
    head.append(words, actions);
    top.append(head, stage(hits, opponent
      ? { name: 'Friend', hits: score(opponent.times).hits, armed: true }
      : { name: 'Bugs', hits: ROUNDS - hits, armed: false }, false, opponent ? 'Your friend: ' + summary(opponent.times) : 'Bugs you missed hold the far end.'));
    page.append(top);

    const lower = el('section', 'sprint-lower');
    if (visitor) {
      const offer = el('div', 'sprint-next');
      const go = el('a', 'btn');
      go.href = '/signup';
      go.dataset.variant = 'primary';
      const face = el('span', 'btn-face');
      face.append(el('span', 'btn-label', 'Create an account'));
      go.append(face);
      const words = el('div');
      words.append(el('h2', 'h2', 'Now write one yourself'),
        el('p', 'muted', 'In a duel you write the program, against another player or the recording of one. The first correct one wins. An account is free.'));
      offer.append(words, go);
      lower.append(offer);
    }
    if (timed) {
      const share = el('div');
      const isWeb = location.protocol === 'https:' || location.protocol === 'http:';
      const url = new URL(location.href);
      url.search = '';
      url.hash = '';
      url.searchParams.set('challenge', code);
      const field = el('input', 'input num');
      field.readOnly = true;
      field.value = code;
      field.setAttribute('aria-label', 'Your challenge code');
      field.onclick = () => field.select();
      const msg = el('p', 'hint');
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
      const row = el('div', 'join');
      row.append(field, copy);
      share.append(el('h2', 'h2', 'Challenge a friend'), el('p', 'muted', 'They get the same five rounds and see your score to beat.'), row, msg);
      lower.append(share);
    }
    const review = el('div');
    review.append(el('h2', 'h2', 'Round review'));
    attempts.forEach(({ pick, time }, i) => {
      const r = rounds[i]!;
      const hit = pick === r.answer;
      const row = el('details', 'sprint-round');
      const line = el('summary');
      line.append(verdict(hit ? 'pass' : 'fail', hit ? '\u2713' : '\u00d7'),
        el('span', 'name', r.title), el('span', 'num', pick === null ? 'Timeout' : hit ? timed ? timeText(time) : 'Correct' : 'Miss'));
      row.append(line, el('p', '', r.task), snippet(r.code));
      if (pick !== null) row.append(el('p', '', 'Your pick was ' + arrayText(r.choices[pick]![0]) + '.'));
      if (opponent) {
        const other = opponent.times[i]!;
        row.append(el('p', 'opp', 'Your friend: ' + (score([other]).hits ? timeText(other) : 'Miss')));
      }
      row.append(explanation(r));
      review.append(row);
    });
    lower.append(review);
    page.append(lower);
    show('results', page);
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
    delete root.dataset.screen;
  };
}
