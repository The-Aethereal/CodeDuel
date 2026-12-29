import { LIMITS } from '@codeduel/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { ContactLine } from '@/features/account/contact-line';

export const metadata: Metadata = { title: 'How duels are kept fair', description: 'Who you play against, how a duel is decided, what is recorded, and what we cannot see.' };

/** Every sentence here has its proof in docs/fair-play.md. Change both together. */
const SECTIONS: [title: string, points: string[]][] = [
  [
    'Who you play against',
    [
      'Everyone in the queue has an account and pressed the button. We run no bots.',
      'When nobody is there you may race a recording of a real player instead. It says that it is a recording, with its date, and it starts only when you ask for it.',
      `Between the same two people, ${LIMITS.ratedPairPerDay} duels a day count for the rating. Further ones are played, but unrated. That limits what a friend or a second account can do for a rating.`,
    ],
  ],
  [
    'How a duel is decided',
    [
      'Both of you get the same problem at the same moment, on one clock that the server keeps. Until the countdown ends nobody is told which problem it is.',
      'It is a problem neither of you has solved here, for as long as there are any left at that level.',
      'The first correct solution that was submitted wins, even if the other one is judged sooner.',
      'Every submission runs in a new container of its own, without a network. Time and memory limits depend on the problem and the language only: slower languages get more.',
      'During the duel you see how many tests the other has passed, and never their code.',
      'Only ranked duels and lobbies marked as rated change a rating. Races against recordings never do. When a new season begins, every rating moves part of the way back to the middle.',
    ],
  ],
  [
    'What happens to suspicion',
    [
      'After a duel both solutions and the replay of both editors are open to everyone with an account. Only someone in a duel has to wait, if it could help them there. Look at how a solution came about.',
      'During duels we record the size of large pastes, time away from the tab and second tabs. That gives a replay a number, which tells a person where to look first. It decides nothing by itself: people paste their own templates and answer the door.',
      'You can report a player from the recap of a finished duel. An administrator looks at it and answers, and the answer is in your settings.',
    ],
  ],
  [
    'When your solution fails',
    [
      'You see which test failed, and its time and memory. The data of hidden tests stays hidden from every player. Only administrators can read it.',
      'In practice, a stress test can find a small input that breaks your solution. You write a simple solution you trust and a small program that makes inputs, and it compares the two solutions.',
      'If a statement is unclear or a test looks wrong, say so at the end of the problem. You get an answer to that as well.',
    ],
  ],
  [
    'What we cannot do',
    [
      'We cannot see a second device, or who sits at the keyboard. Somebody who copies from another screen may go unnoticed.',
      'We will not claim to detect every cheater, and we will not punish anyone because of a number.',
    ],
  ],
];

export default function FairPlayPage() {
  return (
    <div className="page">
      <PageHeader title="How duels are kept fair">Who you play against, how a duel is decided, what is recorded, and what we cannot see.</PageHeader>
      <div className="prose fair">
        {SECTIONS.map(([title, points]) => (
          <section key={title}>
            <h2 className="h2">{title}</h2>
            <ul>
              {points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
        ))}
        <section>
          <h2 className="h2">Money and questions</h2>
          <p>
            CodeDuel is free. There is nothing to buy, so nothing renews and nobody can pay for an advantage. What is stored about you is on <Link href="/privacy">a page of its own</Link>.
          </p>
          <ContactLine />
        </section>
      </div>
    </div>
  );
}
