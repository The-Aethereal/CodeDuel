import type { CSSProperties } from 'react';

/**
 * One épée whose tip stands exactly on the edge of the last test passed, so the picture is the score.
 * `reach` is the share of tests passed. Every part has its own class: a theme decides how it is drawn.
 */
export function Epee({ side, reach }: { side: 'you' | 'opp'; reach: number }) {
  return (
    <div aria-hidden className="epee-track" data-side={side} style={{ '--reach': reach } as CSSProperties}>
      <svg className="epee" viewBox="0 0 640 124">
        <g className="ep-grip">
          <path d="M126 53C98 49 62 50 26 56V68C62 71 98 72 126 69Z" />
          <path className="ep-wrap" d="M40 55v13M52 53.5v15.5M64 52.5v17.5M76 52v18.5M88 51.5v19M100 51.5v19M112 52v18" />
        </g>
        <path className="ep-pommel" d="M26 53H13C5 55 3 59 3 62S5 69 13 71H26Z" />
        <path className="ep-blade" d="M150 57.2 630 60.9V63.1L150 66.8Z" />
        <path className="ep-fuller" d="M160 62H560" />
        <path className="ep-guard" d="M122 16C150 20 168 39 168 62S150 104 122 108C130 92 133 78 133 62S130 32 122 16Z" />
        <path className="ep-rim" d="M122 16C130 32 133 46 133 62S130 92 122 108" />
        <path className="ep-tip" d="M629 58.5H638V65.5H629Z" />
      </svg>
    </div>
  );
}
