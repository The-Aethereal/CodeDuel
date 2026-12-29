'use client';

import { IconContext } from '@phosphor-icons/react';
import { ACHIEVEMENTS } from '@codeduel/shared';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '@/lib/api';
import { bootSession } from '@/lib/auth';
import { getPreferences, useTheme } from '@/lib/preferences';
import { THEMES } from '@/lib/themes';
import { browserZone, keys, useQueueStatus } from '@/lib/queries';
import { followSession, getSocket } from '@/lib/realtime';
import { contactHref, useSite } from '@/lib/site';
import { useSession } from '@/lib/use-session';
import { useShortcut } from '@/lib/use-shortcut';
import { CommandPalette } from './command-palette';
import { ShortcutList } from './shortcuts-sheet';
import { ThemePicker } from './theme-picker';
import { Dock, TopBar } from './top-bar';
import { Dialog } from './ui/dialog';
import { toast, ToastViewport } from './ui/toast';

const makeClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        // Retrying a 404 or a 403 only delays the message the user needs.
        retry: (count, e) =>
          count < 2 && (!(e instanceof ApiError) || e.status === 0 || e.status >= 500),
      },
      // Fail at once without a connection. By default the click is kept and sent when the connection is
      // back, which could be a resignation from minutes ago, and nothing on screen says so.
      mutations: { networkMode: 'always' },
    },
  });

/** Two short tones. Synthesised so there is no audio file to load for a feature that is off by default. */
function chime() {
  try {
    const ctx = new AudioContext();
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + i * 0.13;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });
    setTimeout(() => void ctx.close(), 800);
  } catch {
    // Autoplay rules can refuse; the page navigates either way.
  }
}

function Realtime() {
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useSession();
  useEffect(() => {
    void bootSession();
    return followSession();
  }, []);
  useEffect(() => {
    if (!user) return;
    const s = getSocket();
    const onMatch = ({ code }: { code: string }) => {
      if (getPreferences().sound) chime();
      toast.success('Match found', 'Your duel is about to start.');
      void qc.invalidateQueries({ queryKey: keys.queue });
      void qc.invalidateQueries({ queryKey: keys.activeDuel });
      router.push(`/duels/${code}`);
    };
    const onRemoved = ({ reason }: { reason: 'timeout' | 'left' }) => {
      if (reason === 'timeout')
        toast.info(
          'You left the queue',
          'We lost contact with this tab for too long. Join again when you are ready.',
        );
      void qc.invalidateQueries({ queryKey: keys.queue });
    };
    const onAchievement = ({ id }: { id: keyof typeof ACHIEVEMENTS }) =>
      toast.achievement(`Achievement: ${ACHIEVEMENTS[id].name}`, ACHIEVEMENTS[id].description);
    s.on('match:found', onMatch);
    s.on('match:removed', onRemoved);
    s.on('achievement:earned', onAchievement);
    return () => {
      s.off('match:found', onMatch);
      s.off('match:removed', onRemoved);
      s.off('achievement:earned', onAchievement);
    };
  }, [user, router, qc]);
  return null;
}

/**
 * Says that the site was opened, and in which time zone, so that the player's day begins at their midnight.
 * On loading a page, on coming back to one, and never from a tab nobody is looking at.
 */
function Visit() {
  const id = useSession().user?.id;
  const qc = useQueryClient();
  useEffect(() => {
    if (!id) return;
    let said = '';
    const visit = () => {
      const zone = browserZone();
      const now = `${zone} ${new Date().toDateString()}`;
      if (document.visibilityState !== 'visible' || !zone || said === now) return;
      said = now;
      api<{ changed: boolean }>('/users/me/visit', { method: 'POST', body: { time_zone: zone } }).then(
        ({ changed }) => {
          if (!changed) return;
          void qc.invalidateQueries({ queryKey: [...keys.problems, 'daily'] });
          void qc.invalidateQueries({ queryKey: keys.start });
        },
        () => (said = ''), // again when they come back to the tab
      );
    };
    visit();
    document.addEventListener('visibilitychange', visit);
    return () => document.removeEventListener('visibilitychange', visit);
  }, [id, qc]);
  return null;
}

/** The server drops players it has not heard from, so a closed laptop is never matched. */
function QueueHeartbeat() {
  const queued = useQueueStatus().data?.in_queue ?? false;
  useEffect(() => {
    if (!queued) return;
    const beat = () => getSocket().emit('match:heartbeat');
    beat();
    const t = setInterval(beat, 8_000);
    // Browsers slow timers in background tabs to one a minute. The server's own pings still arrive.
    const { io } = getSocket();
    io.on('ping', beat);
    return () => {
      clearInterval(t);
      io.off('ping', beat);
    };
  }, [queued]);
  return null;
}

export function AppShell({ children }: { children: ReactNode }) {
  const [client] = useState(makeClient);
  return (
    <QueryClientProvider client={client}>
      <Realtime />
      <QueueHeartbeat />
      <Visit />
      <Shell>{children}</Shell>
      <ToastViewport />
    </QueryClientProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { user } = useSession();
  const [palette, setPalette] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [themes, setThemes] = useState(false);
  const { theme } = useTheme();
  const site = useSite();
  const main = useRef<HTMLElement>(null);
  useShortcut('palette', () => {
    setSheet(false);
    setPalette((o) => !o);
  });
  useShortcut('help', () => setSheet(true));
  useShortcut('theme', () => setThemes(true));
  useShortcut('goHome', () => router.push('/'));
  useShortcut('goProblems', () => router.push('/problems'));
  useShortcut('goDuels', () => router.push('/duels'));
  useShortcut('goSprint', () => router.push('/sprint'));
  useShortcut('goLeaderboard', () => router.push('/leaderboard'));
  useShortcut('goSettings', () => router.push('/settings'));
  useShortcut('goProfile', () => router.push(user ? `/u/${user.username}` : '/login'));
  useShortcut('goAdmin', () => router.push('/admin'), user?.role === 'admin');
  // The IDE and duel rooms use the whole window; a footer there would only add a second scrollbar.
  const immersive = /^\/problems\/[^/]+$|^\/duels\/[^/]+$/.test(path);
  return (
    <IconContext.Provider value={{ weight: THEMES[theme].icons }}>
      <div className="app" data-immersive={immersive || undefined}>
        <a href="#main" onClick={() => main.current?.focus()} className="skip-link">
          Skip to content
        </a>
        <TopBar openPalette={() => setPalette(true)} openThemes={() => setThemes(true)} />
        <main
          id="main"
          ref={main}
          tabIndex={-1}
          className="flex min-w-0 flex-1 flex-col focus:outline-none"
        >
          {children}
        </main>
        {!immersive && (
          <>
            <footer className="footer">
              <span>CodeDuel. Compete. Code. Conquer.</span>
              <span className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <Link href="/fair-play">Fair play</Link>
                <Link href="/privacy">What we store</Link>
                <a href={contactHref(site)}>Contact</a>
                <button type="button" onClick={() => setThemes(true)}>
                  Theme: {THEMES[theme].name}
                </button>
                <button type="button" onClick={() => setSheet(true)}>
                  Keyboard shortcuts
                </button>
              </span>
            </footer>
            <Dock />
          </>
        )}
        <CommandPalette
          open={palette}
          onClose={() => setPalette(false)}
          showShortcuts={() => setSheet(true)}
          showThemes={() => setThemes(true)}
        />
        <Dialog open={themes} onClose={() => setThemes(false)} title="Choose a theme" wide>
          <ThemePicker />
        </Dialog>
        <Dialog open={sheet} onClose={() => setSheet(false)} title="Keyboard shortcuts" wide>
          <ShortcutList hideAdmin={user?.role !== 'admin'} />
        </Dialog>
      </div>
    </IconContext.Provider>
  );
}
