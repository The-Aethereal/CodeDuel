import { LANGUAGE_LIST, LIMITS } from '@codeduel/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Piste } from '@/components/piste';
import { ButtonLink } from '@/components/ui/button';
import { LiveNow } from '@/features/landing/live-now';
import { Stage } from '@/features/landing/stage';
import { getLiveDuels, getTopPlayers } from '@/lib/server-api';

export const metadata: Metadata = { title: { absolute: 'CodeDuel: live 1v1 programming duels' } };

const SITUATIONS = [
  { left: 13, right: 8, title: 'Race from your own end', text: 'You both solve the same problem. Your passed tests fill the strip from the left, your opponent\u2019s from the right.' },
  { left: 18, right: 15, title: 'Cross in the middle', text: 'Shared cells have been passed by both of you. The strip shows your best attempt, so a worse one later never sets you back.' },
  { left: 24, right: 15, title: 'Reach the far end', text: 'Only a full strip wins. If you both get there, the solution submitted first takes it, however long each took to judge. If the clock runs out first, the duel is a draw.' },
];

const JUDGING = [
  ['Isolated', 'Every submission runs in its own container with no network and a read-only file system. The container is thrown away afterwards.'],
  ['Test by test', 'Results stream in as each test finishes. You see where a solution breaks before the rest has run.'],
  ['Shown, not told', 'On sample tests you get a line-by-line diff with spaces made visible. Hidden tests show verdict, time and memory only.'],
  ['Replayed', `Your editor is saved every ${LIMITS.snapshotIntervalMs / 1000} seconds during a duel. Afterwards you can watch both sides type, in step with the score.`],
];

export default async function HomePage() {
  const [live, top] = await Promise.all([getLiveDuels(), getTopPlayers()]);
  return (
    <div className="home">
      <section className="hero">
        <h1 className="display">
          <span>One problem. </span>
          <span>Two people. </span>
          <span>First solve wins.</span>
        </h1>
        <div className="hero-side">
          <p className="lede">CodeDuel pairs you with someone at your level and starts the clock. Write the solution before they do.</p>
          <div className="actions">
            <ButtonLink href="/duels" variant="primary" size="lg">
              Find an opponent
            </ButtonLink>
            <ButtonLink href="/problems" size="lg">
              Practise alone
            </ButtonLink>
          </div>
          <p className="hero-aside">
            <Link href="/sprint">Play Bug Sprint</Link> Five quick puzzles. No account needed.
          </p>
        </div>
        <Stage />
      </section>

      <section className="reading">
        <h2 className="h2">Reading the strip</h2>
        <ol>
          {SITUATIONS.map((s, i) => (
            // Each note stands under the part of the strip it is about: your end, the middle, the far end.
            <li key={s.title} className="situation" data-at={i}>
              <Piste size="lg" total={24} left={s.left} right={s.right} />
              <div className="situation-note">
                <h3 className="h3">{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <LiveNow initial={live} top={top} />

      <section className="judging">
        <div>
          <h2 className="h2">How your code is judged</h2>
          <dl>
            {JUDGING.map(([term, text]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h2 className="h2">Languages</h2>
          <table className="table">
            <thead className="sr-only">
              <tr>
                <th>Language</th>
                <th>Version</th>
                <th>Time allowance</th>
              </tr>
            </thead>
            <tbody>
              {LANGUAGE_LIST.map((l) => (
                <tr key={l.id}>
                  <td className="strong">{l.name}</td>
                  <td className="num muted">{l.version}</td>
                  <td className="num r">{l.timeFactor}x</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint">Slower runtimes get a multiple of the time limit, so the language you know is a fair choice.</p>
        </div>
      </section>
    </div>
  );
}
