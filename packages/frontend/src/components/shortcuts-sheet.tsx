'use client';

import { SHORTCUTS, type ShortcutId } from '@/lib/shortcuts';
import { Kbd } from './ui/kbd';

const GROUPS = Object.entries(SHORTCUTS).reduce(
  (map, [id, s]) => map.set(s.group, [...(map.get(s.group) ?? []), id as ShortcutId]),
  new Map<string, ShortcutId[]>(),
);

export function ShortcutList({ hideAdmin = true }: { hideAdmin?: boolean }) {
  return (
    <div className="gap-x-10 sm:columns-2">
      {[...GROUPS].map(([group, ids]) => (
        <section key={group} className="mb-5 break-inside-avoid">
          <h3 className="mb-1 text-xs font-medium text-faint">{group}</h3>
          <dl>
            {ids
              .filter((id) => !(hideAdmin && id === 'goAdmin'))
              .map((id) => (
                <div key={id} className="flex h-8 items-center justify-between gap-4 border-b border-line text-sm">
                  <dt className="truncate text-muted">{SHORTCUTS[id].label}</dt>
                  <dd>
                    <Kbd id={id} />
                  </dd>
                </div>
              ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
