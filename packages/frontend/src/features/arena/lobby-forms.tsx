'use client';

import { roomCodeSchema, type CreateDuelInput } from '@codeduel/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Segmented, Switch } from '@/components/ui/field';
import { InlineError } from '@/components/ui/states';
import { useCreateDuel } from '@/lib/queries';

export function JoinForm() {
  const router = useRouter();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string>();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        // People paste the whole invite link as often as the code.
        const code = roomCodeSchema.safeParse(value.trim().split('/').filter(Boolean).at(-1) ?? '');
        if (code.success) router.push(`/duels/${code.data}`);
        else setError('That is not a room code. Codes are 6 letters and digits, like K7QX2M.');
      }}
    >
      <Field label="Room code or invite link" error={error}>
        {(a) => (
          <div className="flex gap-2">
            <Input
              {...a}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(undefined);
              }}
              placeholder="K7QX2M"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="num uppercase placeholder:normal-case"
            />
            <Button type="submit" disabled={value.trim() === ''}>
              Open
            </Button>
          </div>
        )}
      </Field>
    </form>
  );
}

const DURATIONS = ['15', '30', '45', '60'] as const;

export function CreateForm({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  const create = useCreateDuel();
  const [form, setForm] = useState<Required<CreateDuelInput>>({ difficulty: 'medium', duration_mins: 30, rated: false, allow_spectators: true });
  const set = (patch: Partial<CreateDuelInput>) => setForm((f) => ({ ...f, ...patch }));
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate(form, { onSuccess: (v) => router.push(`/duels/${v.code}`) });
      }}
    >
      <div className="flex flex-wrap gap-x-5 gap-y-3">
        <Segmented
          label="Difficulty"
          value={form.difficulty}
          onChange={(difficulty) => set({ difficulty })}
          options={[
            { value: 'easy', label: 'Easy' },
            { value: 'medium', label: 'Medium' },
            { value: 'hard', label: 'Hard' },
          ]}
        />
        <Segmented
          label="Minutes"
          value={String(form.duration_mins) as (typeof DURATIONS)[number]}
          onChange={(v) => set({ duration_mins: Number(v) })}
          options={DURATIONS.map((d) => ({ value: d, label: d }))}
        />
      </div>
      <Switch label="Rated" hint="Counts for the ladder, up to three times a day against the same person." checked={form.rated} onChange={(rated) => set({ rated })} />
      <Switch label="Let others watch" hint="Spectators see progress, never code." checked={form.allow_spectators} onChange={(allow_spectators) => set({ allow_spectators })} />
      <Button type="submit" className="self-start" pending={create.isPending} disabled={disabled}>
        Open a lobby
      </Button>
      <InlineError error={create.error} />
    </form>
  );
}
