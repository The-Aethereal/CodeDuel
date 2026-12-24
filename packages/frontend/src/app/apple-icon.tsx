import { ImageResponse } from 'next/og';
import { OG } from '@/lib/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: OG.bg }}>
        <svg width="180" height="180" viewBox="0 0 32 32" fill="none" strokeLinecap="square">
          <path d="M7 8 21.5 22.5" stroke={OG.you} strokeWidth="3" />
          <path d="M25 8 17.9 15.1M14.1 18.9 10.5 22.5" stroke={OG.opp} strokeWidth="3" />
          <path d="M19 25 25 19M13 25 7 19" stroke={OG.fg} strokeWidth="2.4" />
        </svg>
      </div>
    ),
    size,
  );
}
