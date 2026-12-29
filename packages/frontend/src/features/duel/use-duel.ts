'use client';

import { isFinal, type DuelView, type ServerToClientEvents, type SubmissionStatus } from '@codeduel/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '@/lib/api';
import { patchUser } from '@/lib/auth';
import { hintServerTime } from '@/lib/clock';
import { fetchDuel, keys } from '@/lib/queries';
import { ensureConnected, type AppSocket } from '@/lib/realtime';
import { useConnection, useSession } from '@/lib/use-session';

export interface FeedItem {
  id: number;
  at: number;
  user_id: string;
  status: SubmissionStatus;
  passed: number;
  total: number;
}

const newer = (a: DuelView | undefined, b: DuelView) => (a && Date.parse(a.server_time) > Date.parse(b.server_time) ? a : b);

/**
 * The authoritative state of one duel. The socket pushes; HTTP provides the first view and takes over
 * while the socket is down. Both write to the same cache entry, and the newer server clock wins.
 */
export function useDuel(code: string) {
  const qc = useQueryClient();
  const session = useSession();
  const connection = useConnection();
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const queryKey = keys.duel(code);
  const userId = session.user?.id ?? null;
  const ready = session.status !== 'loading';

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const view = await fetchDuel(code);
      hintServerTime(view.server_time);
      return newer(qc.getQueryData<DuelView>(queryKey), view);
    },
    enabled: ready,
    retry: (n, e) => n < 3 && (!(e instanceof ApiError) || e.status === 0 || e.status >= 500),
    refetchInterval: (q) => (connection === 'online' || q.state.data?.phase === 'finished' ? false : 4_000),
    staleTime: Infinity,
  });
  const apply = useCallback(
    (view: DuelView) => {
      hintServerTime(view.server_time);
      qc.setQueryData<DuelView>(keys.duel(code), (prev) => newer(prev, view));
    },
    [qc, code],
  );

  // Views carry current ratings; the top bar still has the one from sign-in.
  const rating = query.data?.players.find((p) => p.id === userId)?.rating;
  useEffect(() => {
    if (rating !== undefined) patchUser({ rating });
  }, [rating]);

  useEffect(() => {
    if (!ready) return;
    let socket: AppSocket | null = null;
    let cancelled = false;
    const join = () => {
      socket?.timeout(8_000).emit('duel:join', code, (err, reply) => {
        if (cancelled || err || !reply.ok) return; // HTTP reports the reason when the room cannot be opened.
        apply(reply.data.view);
      });
    };
    const onState: ServerToClientEvents['duel:state'] = (view) => {
      if (view.code !== code) return;
      apply(view);
      if (view.phase === 'finished' || view.phase === 'cancelled') {
        for (const queryKey of [keys.activeDuel, keys.start, ['profile'], ['leaderboard']]) void qc.invalidateQueries({ queryKey });
      }
    };
    const onProgress: ServerToClientEvents['duel:progress'] = (e) => {
      if (e.code !== code) return;
      qc.setQueryData<DuelView>(keys.duel(code), (prev) =>
        prev && {
          ...prev,
          players: prev.players.map((p) =>
            p.id === e.user_id
              ? {
                  ...p,
                  // The score is the best attempt, so a weaker one in progress must not pull it down.
                  passed_tests: Math.max(p.passed_tests, e.passed_tests),
                  total_tests: Math.max(p.total_tests, e.total_tests),
                  attempts: Math.max(p.attempts, e.attempts),
                  last_verdict: e.status,
                }
              : p,
          ),
        },
      );
      if (isFinal(e.status)) {
        setFeed((f) => [{ id: (f[0]?.id ?? 0) + 1, at: Date.now(), user_id: e.user_id, status: e.status, passed: e.passed_tests, total: e.total_tests }, ...f].slice(0, 40));
      }
    };
    void ensureConnected().then((s) => {
      if (cancelled) return;
      socket = s;
      s.on('connect', join);
      s.on('duel:state', onState);
      s.on('duel:progress', onProgress);
      if (s.connected) join();
    });
    return () => {
      cancelled = true;
      if (!socket) return;
      socket.off('connect', join);
      socket.off('duel:state', onState);
      socket.off('duel:progress', onProgress);
      if (socket.connected) socket.emit('duel:leave', code);
    };
  }, [code, ready, userId, apply, qc]);

  return { view: query.data, error: query.data ? null : query.error, refetch: query.refetch, apply, feed, connection, userId, ready };
}
