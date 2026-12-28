'use client';

import type { RecordingSettings } from '@codeduel/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Switch } from '@/components/ui/field';
import { InlineError, Skeleton } from '@/components/ui/states';
import { api } from '@/lib/api';

const KEY = ['recordings'];

export function RecordingsSetting() {
  const qc = useQueryClient();
  const { data, error } = useQuery({ queryKey: KEY, queryFn: () => api<RecordingSettings>('/users/me/recordings') });
  const save = useMutation({
    mutationFn: (ghosts_allowed: boolean) => api<RecordingSettings>('/users/me/recordings', { method: 'PATCH', body: { ghosts_allowed } }),
    onSuccess: (saved) => qc.setQueryData(KEY, saved),
  });
  if (error) return <InlineError error={error} />;
  if (!data) return <Skeleton className="h-12" />;
  return (
    <>
      <Switch
        label="Let others race my recordings"
        hint="When you solve a problem in a duel or a run, someone may later race your recording. They see your name, the date and when your tests passed, and your code only afterwards. Turned off, no new race uses them."
        checked={save.isPending ? save.variables : data.ghosts_allowed}
        onChange={(on) => save.mutate(on)}
      />
      <InlineError error={save.error} />
    </>
  );
}
