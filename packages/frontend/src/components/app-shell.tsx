'use client';

import { ACHIEVEMENTS } from '@codeduel/shared';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ApiError } from '@/lib/api';
import { bootSession } from '@/lib/auth';
import { getPreferences, toggleTheme } from '@/lib/preferences';
import { keys, useQueueStatus } from '@/lib/queries';
import { followSession, getSocket } from '@/lib/realtime';
import { useSession } from '@/lib/use-session';
import { useShortcut } from '@/lib/use-shortcut';
import { CommandPalette } from './command-palette';
import { ShortcutList } from './shortcuts-sheet';
import { TopBar } from './top-bar';
import { Dialog } from './ui/dialog';
import { toast, ToastViewport } from './ui/toast';

const makeClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        // Retrying a 404 or a 403 only delays the message the user needs.
        retry: (count, e) => count < 2 && (!(e instanceof ApiError) || e.status === 0 || e.status >= 500),
      },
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
      if (reason === 'timeout') toast.info('You left the queue', 'We lost contact with this tab for too long. Join again when you are ready.');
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
  const main = useRef<HTMLElement>(null);
  useShortcut('palette', () => {
    setSheet(false);
    setPalette((o) => !o);
  });
  useShortcut('help', () => setSheet(true));
  useShortcut('theme', toggleTheme);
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
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        onClick={() => main.current?.focus()}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-2 focus:z-50 focus:rounded-md focus:bg-you focus:px-3 focus:py-1.5 focus:text-sm focus:text-on-you"
      >
        Skip to content
      </a>
      <TopBar openPalette={() => setPalette(true)} />
      <main id="main" ref={main} tabIndex={-1} className="flex min-w-0 flex-1 flex-col focus:outline-none">
        {children}
      </main>
      {!immersive && (
        <footer className="mt-16 border-t border-line">
          <div className="page flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4 text-xs text-faint">
            <span>CodeDuel. Compete. Code. Conquer.</span>
            <button type="button" className="hover:text-fg" onClick={() => setSheet(true)}>
              Keyboard shortcuts
            </button>
          </div>
        </footer>
      )}
      <CommandPalette open={palette} onClose={() => setPalette(false)} showShortcuts={() => setSheet(true)} />
      <Dialog open={sheet} onClose={() => setSheet(false)} title="Keyboard shortcuts" wide>
        <ShortcutList hideAdmin={user?.role !== 'admin'} />
      </Dialog>
    </div>
  );
}
