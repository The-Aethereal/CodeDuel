import { ArrowRight, Eye } from '@phosphor-icons/react';
import { ratingWindow, roomCodeSchema, tierFor } from '@codeduel/shared';
import { useState } from 'react';
import { formatClock, formatElapsed, formatPercent } from '../../../packages/frontend/src/lib/format';
import { LADDER, LIVE, ME } from './data';
import { Button, cx, Digits, Piste, Segmented, Switch, TierMark, useInterval } from './ui';

export function LiveList({ duels }: { duels: typeof LIVE }) {
  const [gone, setGone] = useState(0);
  useInterval(() => setGone((g) => g + 1), 1000);
  return (
    <ul className="live">
      {duels.map((d) => (
        <li key={d.code}>
          <a href="#duel" onClick={(e) => e.preventDefault()} aria-label={`Watch ${d.a} against ${d.b}`}>
            <span className="live-player" data-side="you">
              <span className="name">{d.a}</span>
              <span className="num muted">{d.ar}</span>
            </span>
            <span className="live-mid">
              <Piste size="md" total={d.total} left={d.l} right={d.r} names={[d.a, d.b]} />
              <span className="live-meta">
                <span className="num">{d.l}</span>
                <span className="live-title">{d.title}</span>
                <span className="num">{d.r}</span>
              </span>
            </span>
            <span className="live-player" data-side="opp">
              <span className="name">{d.b}</span>
              <span className="num muted">{d.br}</span>
            </span>
            <span className="live-end">
              <span className="num strong">{formatClock((d.left - gone) * 1000)}</span>
              <span className="muted watching">
                <Eye size={14} aria-label="Watching" /> <span className="num">{d.watching}</span>
              </span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** The ratings you would accept, drawn around your own on the ladder's real scale. Widens while you wait. */
function RatingScope({ waited }: { waited: number }) {
  const w = ratingWindow({ joinedAt: 0, rd: ME.rd }, waited * 1000);
  const lo = 700;
  const hi = 2100;
  const x = (r: number) => `${((Math.min(hi, Math.max(lo, r)) - lo) / (hi - lo)) * 100}%`;
  return (
    <div className="scope" role="img" aria-label={`Accepting players rated ${Math.round(ME.rating - w)} to ${Math.round(ME.rating + w)}`}>
      <div className="scope-field">
        <i className="scope-window" style={{ left: x(ME.rating - w), right: `calc(100% - ${x(ME.rating + w)})` }} />
        {[1100, 1300, 1500, 1750, 2000].map((t) => (
          <i key={t} className="scope-tier" style={{ left: x(t) }} />
        ))}
        {LADDER.slice(1).map((p) => (
          <i key={p.name} className="scope-player" data-in={Math.abs(p.rating - ME.rating) <= w || undefined} style={{ left: x(p.rating) }} title={`${p.name}, ${p.rating}`} />
        ))}
        <i className="scope-me" style={{ left: x(ME.rating) }} />
      </div>
      <div className="scope-labels" aria-hidden>
        {[1100, 1300, 1500, 1750, 2000].map((t) => (
          <span key={t} style={{ left: x(t) }}>
            {tierFor(t).name}
          </span>
        ))}
      </div>
      <p className="scope-read">
        <span className="num">{Math.round(ME.rating - w)}</span> to <span className="num">{Math.round(ME.rating + w)}</span>
        <span className="muted"> around your {ME.rating}</span>
      </p>
    </div>
  );
}

const MODES = [
  { id: 'ranked', name: 'Ranked', text: 'Changes your rating. The problem fits both of you.', waiting: 3 },
  { id: 'casual', name: 'Casual', text: 'Same rules, nothing at stake.', waiting: 1 },
] as const;

export function Arena({ go }: { go: (s: string) => void }) {
  const [mode, setMode] = useState<'ranked' | 'casual'>('ranked');
  const [waited, setWaited] = useState<number | null>(null);
  useInterval(() => setWaited((w) => (w === null ? w : w + 1)), waited === null ? null : 1000);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [mins, setMins] = useState<'15' | '30' | '45' | '60'>('30');
  const [rated, setRated] = useState(false);
  const [watch, setWatch] = useState(true);
  const searching = waited !== null;
  return (
    <div className="page arena">
      <header className="page-head">
        <h1 className="h1">Arena</h1>
        <p>The first accepted solution wins. If time runs out, it is a draw.</p>
      </header>

      <section className="queue" data-searching={searching || undefined} aria-label="Find an opponent">
        {searching ? (
          <div className="queue-wait" role="status">
            <span className="label">Finding a {mode} opponent</span>
            <Digits className="queue-clock" value={formatElapsed(waited * 1000)} />
          </div>
        ) : (
          <fieldset className="modes">
            <legend className="sr-only">Queue</legend>
            {MODES.map((m) => (
              <label key={m.id} className="mode" data-on={mode === m.id || undefined}>
                <input type="radio" name="mode" checked={mode === m.id} onChange={() => setMode(m.id)} />
                <span className="mode-name">{m.name}</span>
                <span className="mode-text">{m.text}</span>
                <span className="mode-wait">
                  <span className="num">{m.waiting}</span> waiting
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <RatingScope waited={waited ?? 0} />
        <div className="queue-act">
          {searching ? (
            <>
              <Button size="lg" onClick={() => setWaited(null)}>
                Leave the queue
              </Button>
              <p className="hint">The range widens every second. Browse problems meanwhile; we take you to the duel when it starts.</p>
            </>
          ) : (
            <>
              <Button variant="primary" size="lg" onClick={() => setWaited(0)}>
                Find an opponent
              </Button>
              <p className="hint">
                You are <span className="strong">{tierFor(ME.rating).name}</span>, <span className="num strong">{ME.rating}</span>. The range starts here and widens while you wait.
              </p>
            </>
          )}
        </div>
      </section>

      <div className="arena-grid">
        <section>
          <h2 className="h2">Live now</h2>
          <LiveList duels={LIVE} />
          <h2 className="h2 mt">This season</h2>
          <table className="table ladder">
            <thead>
              <tr>
                <th className="r">Rank</th>
                <th>Player</th>
                <th>Tier</th>
                <th className="r">Rating</th>
                <th className="r wide">Record</th>
                <th className="r wide">Won</th>
              </tr>
            </thead>
            <tbody>
              {LADDER.map((p) => (
                <tr key={p.name} data-me={p.name === ME.name || undefined}>
                  <td className="num r">{p.rank}</td>
                  <td className="name">{p.name}</td>
                  <td>
                    <span className="tier-cell">
                      <TierMark rating={p.rating} />
                      <span className="wide">{tierFor(p.rating).name}</span>
                    </span>
                  </td>
                  <td className="num r strong">{p.rating}</td>
                  <td className="num r wide">
                    {p.w}-{p.l}
                  </td>
                  <td className="num r wide">{formatPercent(p.w, p.w + p.l, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <aside className="friends">
          <section>
            <h2 className="h2">Join a friend</h2>
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                const ok = roomCodeSchema.safeParse(code.trim().split('/').filter(Boolean).at(-1) ?? '');
                if (ok.success) go('duel');
                else setError('That is not a room code. Codes are 6 letters and digits, like K7QX2M.');
              }}
            >
              <label className="label" htmlFor="room">
                Room code or invite link
              </label>
              <div className="join">
                <input
                  id="room"
                  className="input num"
                  placeholder="K7QX2M"
                  autoComplete="off"
                  spellCheck={false}
                  value={code}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'room-error' : undefined}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    setError('');
                  }}
                />
                <Button type="submit" disabled={!code.trim()} icon={<ArrowRight size={16} aria-hidden />}>
                  Open
                </Button>
              </div>
              {error && (
                <p id="room-error" role="alert" className="error">
                  {error}
                </p>
              )}
            </form>
          </section>
          <section className={cx('lobby')}>
            <h2 className="h2">Open a lobby</h2>
            <Segmented label="Difficulty" value={difficulty} onChange={setDifficulty} options={[['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]} />
            <Segmented label="Minutes" value={mins} onChange={setMins} options={[['15', '15'], ['30', '30'], ['45', '45'], ['60', '60']]} />
            <Switch label="Rated" hint="Counts for the ladder, up to three times a day against the same person." checked={rated} onChange={setRated} />
            <Switch label="Let others watch" hint="Spectators see progress, never code." checked={watch} onChange={setWatch} />
            <Button>Open a lobby</Button>
          </section>
        </aside>
      </div>
    </div>
  );
}
