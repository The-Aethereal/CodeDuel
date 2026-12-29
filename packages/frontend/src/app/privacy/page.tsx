import { LIMITS } from '@codeduel/shared';
import type { Metadata } from 'next';
import { PageHeader } from '@/components/page-header';
import { ContactLine } from '@/features/account/contact-line';

export const metadata: Metadata = { title: 'What we store', description: 'What CodeDuel keeps about you, who can see it, and how to remove it.' };

/** Keep in step with schema.prisma, `eraseAccount` in the API's account.ts, and deploy/. */
const ROWS: [what: string, who: string, long: string][] = [
  ['Username, bio, rating, duels won and lost, solved problems, achievements, the days you were active', 'Everyone, on your profile', 'Until you delete your account'],
  ['Email address', 'You and the administrators', 'Until you delete your account'],
  ['Password, as a hash that cannot be turned back into it', 'Nobody', 'Until you delete your account'],
  ['The id and address of a Google, GitHub, Discord or GitLab account you connect', 'You', 'Until you disconnect it'],
  ['Code you submit in practice', 'You and the administrators', 'Until you delete your account'],
  ['Code you submit in a duel or a run', 'Anyone signed in, once it is over', 'Until you delete your account'],
  [`Your editor during a duel or a run, every ${LIMITS.snapshotIntervalMs / 1000} seconds`, 'Anyone signed in, once it is over', 'Until you delete your account'],
  ['How your duels and runs went: when you submitted and how many tests passed', 'Everyone, once they are over. Other players may race what you solved; you can turn that off', 'Until you delete your account'],
  ['In a duel: the size of large pastes, time away from the tab, a second tab. Never the text you paste', 'Administrators', 'Until you delete your account'],
  ['Reports you send, and the answers', 'You and the administrators', 'Until you or the player you reported deletes the account'],
  ['What another player reports about you', 'That player and the administrators', 'Until you or that player deletes the account'],
  ['Code you only run', 'You, and the administrators while it runs', '15 minutes'],
  ['Your time zone, so that your day begins at your midnight', 'Nobody', 'Until you delete your account'],
  ['On which days you opened the site, to count how many players come back', 'Administrators, as totals', '400 days, or until you delete your account'],
  ['Which browser you signed in with, for each session', 'Nobody, unless we look into a stolen session', '30 days after you last used it'],
  ['Your network address and the addresses of the pages you open, in the web server’s log and to slow down attacks. Without an account your time zone is among them', 'Whoever runs the server', 'Until the log is full and starts over; one day for the limits'],
];

export default function PrivacyPage() {
  return (
    <div className="page">
      <PageHeader title="What we store">Everything CodeDuel keeps about you, who can see it, and how to remove it.</PageHeader>
      <div className="stored">
        <table className="table">
          <thead>
            <tr>
              <th>What</th>
              <th>Who can see it</th>
              <th>How long</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([what, who, long]) => (
              <tr key={what}>
                <td>{what}</td>
                <td data-label="Who can see it">{who}</td>
                <td data-label="How long">{long}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="prose stored-text">
        <h2 className="h2">What we do not do</h2>
        <p>There are no advertisements, no analytics services and no trackers. We do not sell or share what is stored here. The only cookies keep you signed in. Your drafts, theme and editor settings stay in your browser.</p>
        <h2 className="h2">Removing it</h2>
        <p>
          When you are signed in, you can delete your account under <a href="/settings#data">Settings, Your data</a>. Your name, email, code and recordings are removed at once; a page that was just looked at may show your name for another minute. A finished duel also belongs to your opponent, so its result stays, without your name. Copies in the server&rsquo;s backups disappear as newer backups replace them; the 14 most recent are kept.
        </p>
        <h2 className="h2">Questions</h2>
        <ContactLine />
      </div>
    </div>
  );
}
