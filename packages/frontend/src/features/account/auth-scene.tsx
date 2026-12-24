'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Epee } from '@/components/epee';
import { Piste } from '@/components/piste';

const CELLS = 12;
/** Both blades start on guard, so the scene is never empty. */
const ON_GUARD = 4;
const Progress = createContext<(share: number) => void>(() => {});

/** Tells the scene how much of the form is filled in correctly, from 0 to 1. */
export function useAuthProgress(share: number) {
  const report = useContext(Progress);
  useEffect(() => report(share), [report, share]);
}

/** The forms play the product's own picture: every field you get right moves your blade along the strip. */
export function AuthScene({ children }: { children: ReactNode }) {
  const [share, setShare] = useState(0);
  const you = ON_GUARD + Math.round(share * (CELLS - ON_GUARD));
  return (
    <Progress value={setShare}>
      <div className="auth">
        <div className="auth-form">{children}</div>
        <div aria-hidden className="auth-scene">
          <p className="display-2">First solve wins.</p>
          <div className="engagement">
            <div className="lane">
              <Epee side="you" reach={you / CELLS} />
              <Epee side="opp" reach={ON_GUARD / CELLS} />
            </div>
            <Piste size="lg" total={CELLS} left={you} right={ON_GUARD} />
          </div>
        </div>
      </div>
    </Progress>
  );
}
