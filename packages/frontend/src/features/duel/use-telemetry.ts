'use client';

import { LIMITS, type IntegrityKind, type LanguageId } from '@codeduel/shared';
import { useCallback, useEffect, useRef } from 'react';
import { getSocket } from '@/lib/realtime';

const PASTE_MIN = 40;
const BLUR_MIN_MS = 1_000;

/**
 * What a live duel records: periodic snapshots for the replay, and three signals for reviewers. Only
 * sizes and durations leave the browser, never pasted text. Nothing is sent before the start or after
 * the end. Keep `RecordingNotice` in step with this file.
 */
export function useTelemetry(code: string, live: boolean) {
  const latest = useRef<{ language: LanguageId; source: string } | null>(null);
  const sent = useRef('');

  const report = useCallback(
    (kind: IntegrityKind, amount: number) => {
      const s = getSocket();
      if (s.connected) s.emit('duel:integrity', { code, kind, amount: Math.round(amount) });
    },
    [code],
  );

  useEffect(() => {
    if (!live) return;
    const push = () => {
      const now = latest.current;
      const s = getSocket();
      if (!now || !s.connected) return;
      const fingerprint = `${now.language}\n${now.source}`;
      if (fingerprint === sent.current || new TextEncoder().encode(now.source).length > LIMITS.sourceBytes) return;
      sent.current = fingerprint;
      s.emit('duel:snapshot', { code, ...now });
    };
    push();
    const t = setInterval(push, LIMITS.snapshotIntervalMs);
    return () => clearInterval(t);
  }, [code, live]);

  useEffect(() => {
    if (!live) return;
    let awaySince: number | null = null;
    const leave = () => {
      awaySince ??= Date.now();
    };
    const back = () => {
      if (awaySince === null || document.hidden || !document.hasFocus()) return;
      const away = Date.now() - awaySince;
      awaySince = null;
      if (away >= BLUR_MIN_MS) report('blur', away);
    };
    const onVisibility = () => (document.hidden ? leave() : back());
    window.addEventListener('blur', leave);
    window.addEventListener('focus', back);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', leave);
      window.removeEventListener('focus', back);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [live, report]);

  useEffect(() => {
    if (!live) return;
    const channel = new BroadcastChannel(`cd-duel-${code}`);
    let reported = false;
    channel.onmessage = (e) => {
      if (e.data === 'hello') channel.postMessage('here');
      if (reported) return;
      reported = true;
      report('multi_tab', 1);
    };
    channel.postMessage('hello');
    return () => channel.close();
  }, [code, live, report]);

  const onSource = useCallback((language: LanguageId, source: string) => {
    latest.current = { language, source };
  }, []);
  const onPaste = useCallback(
    (chars: number) => {
      if (live && chars >= PASTE_MIN) report('paste', chars);
    },
    [live, report],
  );
  return { onSource, onPaste };
}
