import { tierFor, TIERS, VERDICT_META, type Difficulty, type SubmissionStatus } from '@codeduel/shared';
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { verdictTone } from '../../../packages/frontend/src/lib/format';
import { pisteCells, pisteTotal } from '../../../packages/frontend/src/lib/piste';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function useInterval(fn: () => void, ms: number | null) {
  const saved = useRef(fn);
  useEffect(() => {
    saved.current = fn;
  });
  useEffect(() => {
    if (ms === null) return;
    const t = setInterval(() => saved.current(), ms);
    return () => clearInterval(t);
  }, [ms]);
}

// ── Controls ─────────────────────────────────────────────────────────────────────────────────────
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: ReactNode;
  keys?: string;
  pending?: boolean;
}
export function Button({ variant = 'secondary', size = 'md', icon, keys, pending, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button type="button" {...rest} disabled={disabled || pending} aria-busy={pending || undefined} className={cx('btn', className)} data-variant={variant} data-size={size}>
      <span className="btn-face">
        {icon}
        <span className="btn-label">{children}</span>
        {keys && <kbd>{keys}</kbd>}
      </span>
    </button>
  );
}

export function Segmented<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[] }) {
  const name = useId();
  return (
    <fieldset className="field">
      <legend className="label">{label}</legend>
      <div className="seg" style={{ '--n': options.length, '--i': options.findIndex(([v]) => v === value) } as CSSProperties}>
        <i className="seg-thumb" aria-hidden />
        {options.map(([v, text]) => (
          <label key={v} data-on={v === value || undefined}>
            <input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Switch({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="switch-row">
      <label htmlFor={id}>
        <span className="switch-label">{label}</span>
        <span className="hint">{hint}</span>
      </label>
      <button id={id} type="button" role="switch" aria-checked={checked} className="switch" onClick={() => onChange(!checked)}>
        <i />
      </button>
    </div>
  );
}

export function Tabs<T extends string>({ label, value, onChange, tabs }: { label: string; value: T; onChange: (v: T) => void; tabs: readonly (readonly [T, string])[] }) {
  const refs = useRef(new Map<T, HTMLButtonElement>());
  return (
    <div
      role="tablist"
      aria-label={label}
      className="tabs"
      onKeyDown={(e) => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        const next = tabs[(tabs.findIndex(([v]) => v === value) + step + tabs.length) % tabs.length]![0];
        onChange(next);
        refs.current.get(next)?.focus();
      }}
    >
      {tabs.map(([v, text]) => (
        <button key={v} type="button" role="tab" aria-selected={v === value} tabIndex={v === value ? 0 : -1} onClick={() => onChange(v)} ref={(el) => void (el ? refs.current.set(v, el) : refs.current.delete(v))}>
          {text}
        </button>
      ))}
    </div>
  );
}

// ── The strip ────────────────────────────────────────────────────────────────────────────────────
export function Piste({ total, left, right, size = 'md', active, numbered, names = ['You', 'Opponent'] }: { total: number; left: number; right: number; size?: 'sm' | 'md' | 'lg' | 'xl'; active?: boolean; numbered?: boolean; names?: [string, string] }) {
  const n = pisteTotal(total);
  const cells = pisteCells(n, left, right);
  const next = cells.findIndex((c) => !c.left);
  return (
    <div className="piste" data-size={size} role="img" aria-label={`${names[0]} passed ${left} of ${n} tests, ${names[1]} passed ${right} of ${n}`}>
      <div className="piste-cells">
        {cells.map((c, i) => (
          <span key={i} className="cell" data-l={c.left || undefined} data-r={c.right || undefined} data-next={(active && i === next) || undefined} style={{ '--d': `${i * 14}ms` } as CSSProperties} />
        ))}
      </div>
      {numbered && (
        <div className="piste-scale" aria-hidden>
          {cells.map((_, i) => (
            <span key={i}>{i + 1}</span>
          ))}
        </div>
      )}
    </div>
  );
}

/** One épée, drawn point to the right. Every part has a class so a theme decides how it is rendered. */
export function Epee({ side, reach }: { side: 'you' | 'opp'; reach: number }) {
  return (
    <div className="epee-track" data-side={side} style={{ '--reach': reach } as CSSProperties}>
      <svg className="epee" viewBox="0 0 640 124" aria-hidden>
        <g className="ep-grip">
          <path d="M126 53C98 49 62 50 26 56V68C62 71 98 72 126 69Z" />
          <path className="ep-wrap" d="M40 55v13M52 53.500v15.500M64 52.500v17.500M76 52v18.500M88 51.500v19M100 51.500v19M112 52v18" />
        </g>
        <path className="ep-pommel" d="M26 53H13C5 55 3 59 3 62S5 69 13 71H26Z" />
        <path className="ep-blade" d="M150 57.200 630 60.900V63.100L150 66.800Z" />
        <path className="ep-fuller" d="M160 62H560" />
        <path className="ep-guard" d="M122 16C150 20 168 39 168 62S150 104 122 108C130 92 133 78 133 62S130 32 122 16Z" />
        <path className="ep-rim" d="M122 16C130 32 133 46 133 62S130 92 122 108" />
        <path className="ep-tip" d="M629 58.500H638V65.500H629Z" />
      </svg>
    </div>
  );
}

// ── Small marks ──────────────────────────────────────────────────────────────────────────────────
export function TierMark({ rating }: { rating: number }) {
  const i = TIERS.findIndex((t) => t.id === tierFor(rating).id);
  return (
    <svg viewBox="0 0 12 12" className="tier" role="img" aria-label={tierFor(rating).name}>
      {i === 0 && <circle cx="6" cy="6" r="2.400" />}
      {i >= 1 && i < 4 && <path d="m2 5.200 4-3 4 3" />}
      {i >= 2 && i < 4 && <path d="m2 8 4-3 4 3" />}
      {i === 3 && <path d="m2 10.800 4-3 4 3" />}
      {i >= 4 && <path d="M6 1.200 10.800 6 6 10.800 1.200 6Z" />}
    </svg>
  );
}

const BARS: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };
export const DifficultyMark = ({ value }: { value: Difficulty }) => (
  <span className="difficulty">
    <span aria-hidden className="difficulty-bars">
      {[1, 2, 3].map((n) => (
        <i key={n} data-on={n <= BARS[value] || undefined} />
      ))}
    </span>
    {value[0]!.toUpperCase() + value.slice(1)}
  </span>
);

export const Verdict = ({ status, short }: { status: SubmissionStatus; short?: boolean }) => (
  <span className="verdict" data-tone={verdictTone(status)} title={VERDICT_META[status].label}>
    {short ? VERDICT_META[status].short : VERDICT_META[status].label}
  </span>
);

/** Digits sit in their own boxes, so a theme can print them on plates and a clock never shifts. */
export function Digits({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cx('digits', className)} aria-label={value} role="text">
      {[...value].map((c, i) => (
        <span key={`${value.length - i}`} aria-hidden data-sep={/\D/.test(c) || undefined}>
          <span key={c} className="digit">
            {c}
          </span>
        </span>
      ))}
    </span>
  );
}

export const Logo = () => (
  <span className="logo">
    <svg viewBox="0 0 20 20" aria-hidden fill="none">
      <path className="logo-you" d="M3 4.500 14.500 16" />
      <path className="logo-opp" d="M17 4.500 11.400 10.100M8.600 12.900 5.500 16" />
      <path className="logo-hilt" d="M12 17.200 16.200 13M8 17.200 3.800 13" />
    </svg>
    <span>CodeDuel</span>
  </span>
);

// ── Code ─────────────────────────────────────────────────────────────────────────────────────────
const TOKEN = /(\/\/.*)|(#\s*\w+)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|<bits\/[^>]+>)|\b(using|namespace|while|for|if|else|return|break|true|false|nullptr)\b|\b(int|bool|char|string|vector|void|auto|std)\b|\b(\d[\w.]*)\b|\b([a-z_]\w*)(?=\()/g;
const KIND = ['', 'com', 'pre', 'str', 'key', 'type', 'num', 'fn'];
function highlight(line: string): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of line.matchAll(TOKEN)) {
    if (m.index > at) out.push(line.slice(at, m.index));
    out.push(
      <span key={m.index} className={`t-${KIND[m.findIndex((g, i) => i > 0 && g !== undefined)]}`}>
        {m[0]}
      </span>,
    );
    at = m.index + m[0].length;
  }
  out.push(line.slice(at));
  return out;
}
export function Code({ source, label, onChange }: { source: string; label: string; onChange?: (s: string) => void }) {
  const lines = source.replace(/\n$/, '').split('\n');
  const [line, setLine] = useState(-1);
  const track = (el: HTMLTextAreaElement) => setLine(el.value.slice(0, el.selectionStart).split('\n').length - 1);
  return (
    <div className="code" tabIndex={onChange ? undefined : 0} role={onChange ? undefined : 'region'} aria-label={onChange ? undefined : label}>
      <div className="code-inner">
        <div className="code-lines" aria-hidden={onChange ? true : undefined}>
          {lines.map((l, i) => (
            <div key={i} className="code-line" data-active={i === line || undefined}>
              <span className="code-no">{i + 1}</span>
              <span className="code-text">{highlight(l)}</span>
            </div>
          ))}
        </div>
        {onChange && (
          <textarea
            aria-label={label}
            value={source}
            spellCheck={false}
            wrap="off"
            onChange={(e) => {
              onChange(e.target.value);
              track(e.target);
            }}
            onSelect={(e) => track(e.currentTarget)}
            onBlur={() => setLine(-1)}
          />
        )}
      </div>
    </div>
  );
}
