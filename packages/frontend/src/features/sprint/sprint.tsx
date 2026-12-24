'use client';

import { useEffect, useRef } from 'react';
import { mountSprint } from './view';
import './sprint.css';

export function Sprint() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => mountSprint(root.current!), []);
  return (
    <>
      <div ref={root} className="sprint" />
      <noscript>Turn on JavaScript to play Bug Sprint.</noscript>
    </>
  );
}
