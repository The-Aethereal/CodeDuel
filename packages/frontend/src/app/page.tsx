import { LANGUAGE_LIST, LIMITS } from '@codeduel/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Piste } from '@/components/piste';
import { ButtonLink } from '@/components/ui/button';
import { LiveNow } from '@/features/landing/live-now';
import { PisteDemo } from '@/features/landing/piste-demo';
import { getLiveDuels, getTopPlayers } from '@/lib/server-api';

export const metadata: Metadata = { title: { absolute: 'CodeDuel: live 1v1 programming duels' } };

const SITUATIONS = [
  { left: 13, right: 8, title: 'Race from your own end', text: 'You both solve the same problem. Your passed tests fill the strip from the left, your opponent\u2019s from the right.' },
  { left: 18, right: 15, title: 'Cross in the middle', text: 'Cut cells have been passed by both of you. The strip shows your best attempt, so a worse one later never sets you back.' },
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
    <>
      <section className="page grid items-center gap-x-14 gap-y-10 pt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pt-16">
        <div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            One problem.
            <br />
            Two people.
            <br />
            First solve wins.
          </h1>
          <p className="mt-5 max-w-[46ch] text-lg text-muted">CodeDuel pairs you with someone at your level and starts the clock. Write the solution before they do.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <ButtonLink href="/duels" variant="primary" size="lg">
              Find an opponent
            </ButtonLink>
            <ButtonLink href="/problems" size="lg">
              Practise alone
            </ButtonLink>
          </div>
          <p className="mt-4 text-sm text-muted">
            <Link className="font-medium text-you hover:underline" href="/sprint">Play Bug Sprint →</Link>
            <span className="ml-2">Five quick puzzles. No account needed.</span>
          </p>
        </div>
        <PisteDemo />
      </section>

      <section className="page mt-24">
        <h2 className="text-lg font-semibold tracking-tight">Reading the strip</h2>
        <ol className="mt-4 border-t border-line">
          {SITUATIONS.map((s) => (
            <li key={s.title} className="grid items-center gap-x-12 gap-y-3 border-b border-line py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
              <div>
                <h3 className="font-medium">{s.title}</h3>
                <p className="mt-0.5 max-w-[56ch] text-sm text-muted">{s.text}</p>
              </div>
              <Piste size="md" total={24} left={s.left} right={s.right} />
            </li>
          ))}
        </ol>
      </section>

      <LiveNow initial={live} top={top} />

      <section className="page mt-24 grid items-start gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">How your code is judged</h2>
          <dl className="mt-4 divide-y divide-line border-y border-line">
            {JUDGING.map(([term, text]) => (
              <div key={term} className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[130px_1fr]">
                <dt className="text-sm font-medium">{term}</dt>
                <dd className="max-w-[62ch] text-sm text-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Languages</h2>
          <table className="mt-4 w-full border-y border-line text-sm">
            <thead className="sr-only">
              <tr>
                <th>Language</th>
                <th>Version</th>
                <th>Time allowance</th>
              </tr>
            </thead>
            <tbody>
              {LANGUAGE_LIST.map((l) => (
                <tr key={l.id} className="border-b border-line last:border-0 [&>td]:h-9">
                  <td className="font-medium">{l.name}</td>
                  <td className="num text-xs text-muted">{l.version}</td>
                  <td className="num text-right text-xs text-muted">{l.timeFactor}x</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-faint">Slower runtimes get a multiple of the time limit, so the language you know is a fair choice.</p>
        </div>
      </section>
    </>
  );
}
