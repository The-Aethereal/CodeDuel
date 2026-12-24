import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DOSSIERS, type Dossier } from './dossier';
import type { ThemeId } from './themes';
import './shell.css';

const SCREENS = [['home', 'Home'], ['arena', 'Arena'], ['duel', 'Duel room'], ['recap', 'Recap']] as const;
const VIEWS = [['desktop', 'Desktop'], ['mobile', 'Mobile'], ['both', 'Both'], ['all', 'All six']] as const;
type Screen = (typeof SCREENS)[number][0];
type View = (typeof VIEWS)[number][0];
const TOKENS = ['bg', 'panel', 'raised', 'line', 'line-strong', 'fg', 'muted', 'you', 'opp', 'pass', 'fail', 'slow'] as const;
const TOKEN_NAMES: Record<(typeof TOKENS)[number], string> = { bg: 'Ground', panel: 'Panel', raised: 'Raised', line: 'Line', 'line-strong': 'Strong line', fg: 'Text', muted: 'Secondary', you: 'You, accent', opp: 'Opponent', pass: 'Accepted', fail: 'Wrong', slow: 'Too slow' };

const read = (): { theme: ThemeId; screen: Screen; view: View; notes: boolean } => {
  const q = new URLSearchParams(location.hash.slice(1));
  return {
    theme: DOSSIERS.find((d) => d.id === q.get('theme'))?.id ?? 'apparatus',
    screen: SCREENS.find(([s]) => s === q.get('screen'))?.[0] ?? 'home',
    view: VIEWS.find(([v]) => v === q.get('view'))?.[0] ?? 'desktop',
    notes: q.get('notes') === '1',
  };
};

/** One live preview. The page inside is never reloaded: theme and screen arrive as messages, so its state survives. */
function Frame({ theme, screen, kind, onKey, onRead }: { theme: ThemeId; screen: Screen; kind: 'desktop' | 'mobile' | 'card'; onKey?: (e: KeyboardEvent) => void; onRead?: (d: Document) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [src] = useState(`/preview.html?theme=${theme}&screen=${screen}`);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e!.contentRect.width, h: e!.contentRect.height }));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  useEffect(() => frame.current?.contentWindow?.postMessage({ type: 'lab', theme, screen }, location.origin), [theme, screen]);
  // A narrow pane still shows the desktop layout, only smaller.
  const width = kind === 'mobile' ? 390 : kind === 'card' ? 1440 : size.w >= 1200 ? size.w : 1440;
  const scale = kind === 'mobile' ? 1 : size.w ? size.w / width : 1;
  return (
    <div ref={box} className={kind === 'card' ? undefined : 'frame'} data-kind={kind} style={kind === 'card' ? { position: 'absolute', inset: 0 } : kind === 'mobile' ? { width: 390, height: '100%', maxHeight: 844 } : undefined}>
      {size.w > 0 && (
        <iframe
          ref={frame}
          src={src}
          title={`${screen}, ${theme}, ${kind}`}
          tabIndex={kind === 'card' ? -1 : undefined}
          width={width}
          height={size.h / scale}
          style={{ transform: `scale(${scale})` }}
          onLoad={(e) => {
            const w = e.currentTarget.contentWindow!;
            w.postMessage({ type: 'lab', theme, screen }, location.origin);
            if (onKey) w.addEventListener('keydown', onKey);
            onRead?.(w.document);
          }}
        />
      )}
    </div>
  );
}

function Notes({ d, colors }: { d: Dossier; colors: Record<string, string> }) {
  const [copied, setCopied] = useState('');
  return (
    <aside className="notes" aria-label={`About ${d.name}`}>
      <h2>{d.name}</h2>
      <p>{d.line}</p>
      <div className="verdict-line">
        <b>
          Rank {d.rank} of 6. {{ Default: 'My default', Ship: 'I would ship it', Hold: 'I would hold it back', Discard: 'I would discard it' }[d.verdict]}
        </b>
        {d.ruling}
      </div>
      <div className="palette">
        {TOKENS.map((t) => (
          <button key={t} type="button" title="Copy" onClick={() => void navigator.clipboard?.writeText(colors[t] ?? '').then(() => setCopied(t))}>
            <i style={{ background: colors[t] }} />
            {copied === t ? 'Copied' : TOKEN_NAMES[t]}
            <code>{colors[t]?.toUpperCase()}</code>
          </button>
        ))}
      </div>
      <dl>
        {([['Philosophy', d.philosophy], ['Personality', d.personality], ['Type', d.type], ['Surfaces', d.surfaces], ['Motion and feedback', d.motion], ['Strongest at', d.strengths], ['Risks', d.risks], ['Why it suits CodeDuel', d.why]] as const).map(([t, x]) => (
          <div key={t}>
            <dt>{t}</dt>
            <dd>{x}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}

function Lab() {
  const [s, setS] = useState(read);
  const [palettes, setPalettes] = useState<Record<string, Record<string, string>>>({});
  const set = useCallback((p: Partial<typeof s>) => setS((o) => ({ ...o, ...p })), []);
  useEffect(() => history.replaceState(null, '', `#theme=${s.theme}&screen=${s.screen}&view=${s.view}${s.notes ? '&notes=1' : ''}`), [s]);
  const onKey = useCallback(
    (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName ?? '')) return;
      const d = DOSSIERS[Number(e.key) - 1];
      if (d) set({ theme: d.id });
      if (e.key === 'n') setS((o) => ({ ...o, notes: !o.notes }));
    },
    [set],
  );
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === location.origin && e.data?.type === 'lab-go') set({ screen: e.data.screen });
    };
    addEventListener('keydown', onKey);
    const onHash = () => setS(read());
    addEventListener('hashchange', onHash);
    addEventListener('message', onMessage);
    return () => {
      removeEventListener('keydown', onKey);
      removeEventListener('hashchange', onHash);
      removeEventListener('message', onMessage);
    };
  }, [onKey, set]);
  // Reads every palette out of the stylesheet a preview has loaded.
  const onRead = useCallback((doc: Document) => {
    const scan = () => {
      const out: Record<string, Record<string, string>> = {};
      for (const { id } of DOSSIERS) {
        const probe = doc.createElement('div');
        probe.dataset.theme = id;
        doc.body.append(probe);
        const css = doc.defaultView!.getComputedStyle(probe);
        out[id] = Object.fromEntries(TOKENS.map((t) => [t, css.getPropertyValue(`--${t}`).trim()]));
        probe.remove();
      }
      if (out.apparatus!.bg) setPalettes(out);
      else setTimeout(scan, 150);
    };
    scan();
  }, []);
  const d = DOSSIERS.find((x) => x.id === s.theme)!;
  return (
    <div className="lab">
      <header className="lab-bar">
        <div className="lab-themes" role="group" aria-label="Theme">
          {DOSSIERS.map((x, i) => (
            <button key={x.id} type="button" aria-pressed={x.id === s.theme && s.view !== 'all'} onClick={() => set({ theme: x.id, ...(s.view === 'all' ? { view: 'desktop' as const } : {}) })}>
              <small>{i + 1}</small>
              {x.name}
              <span className="chip" aria-hidden>
                {['bg', 'you', 'opp'].map((t) => (
                  <i key={t} style={{ background: palettes[x.id]?.[t] }} />
                ))}
              </span>
            </button>
          ))}
        </div>
        <div className="lab-tools">
          <div className="lab-set" role="group" aria-label="Screen">
            {SCREENS.map(([v, t]) => (
              <button key={v} type="button" aria-pressed={v === s.screen} onClick={() => set({ screen: v })}>
                {t}
              </button>
            ))}
          </div>
          <div className="lab-set" role="group" aria-label="Size">
            {VIEWS.map(([v, t]) => (
              <button key={v} type="button" aria-pressed={v === s.view} onClick={() => set({ view: v })}>
                {t}
              </button>
            ))}
          </div>
          <button type="button" className="lab-notes-btn" aria-pressed={s.notes} onClick={() => set({ notes: !s.notes })}>
            Notes
          </button>
        </div>
      </header>
      <div className="lab-body">
        {s.view === 'all' ? (
          <div className="lab-all">
            {DOSSIERS.map((x) => (
              <figure key={x.id}>
                <div className="lab-card">
                  <Frame theme={x.id} screen={s.screen} kind="card" onRead={onRead} />
                  <button type="button" aria-label={`Open ${x.name}`} onClick={() => set({ theme: x.id, view: 'desktop' })} />
                </div>
                <figcaption>
                  <b>{x.name}</b>
                  <span>{x.line}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="lab-stage" data-view={s.view}>
            {s.view !== 'mobile' && <Frame key="d" theme={s.theme} screen={s.screen} kind="desktop" onKey={onKey} onRead={onRead} />}
            {s.view !== 'desktop' && <Frame key="m" theme={s.theme} screen={s.screen} kind="mobile" onKey={onKey} onRead={onRead} />}
          </div>
        )}
        {s.notes && s.view !== 'all' && <Notes d={d} colors={palettes[d.id] ?? {}} />}
      </div>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<Lab />);
