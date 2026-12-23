'use client';

import { createProblemSchema, type Difficulty } from '@codeduel/shared';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Field, Input, Segmented, Textarea } from '@/components/ui/field';
import { InlineError } from '@/components/ui/states';
import { adminApi } from '@/lib/queries';

export const slugify = (title: string) =>
  title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);

/** Only what the API needs to create a draft. Everything else happens in the editor it opens next. */
export function NewProblem() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const create = useMutation({ mutationFn: adminApi.createProblem, onSuccess: (p) => router.replace(`/admin/problems/${p.id}`) });
  const body = { title, slug: slug ?? slugify(title), description, difficulty };
  const parsed = createProblemSchema.safeParse(body);
  const issue = (k: string) => (parsed.success ? undefined : parsed.error.issues.find((i) => i.path[0] === k)?.message);
  return (
    <>
      <PageHeader title="New problem">It starts as a draft. Add tests and a checker on the next page, then publish.</PageHeader>
      <form
        className="flex max-w-2xl flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (parsed.success) create.mutate(parsed.data);
        }}
      >
        <Field label="Title">{(a) => <Input {...a} autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
        <Field label="Address" hint={`/problems/${body.slug || '...'}`} error={body.slug ? issue('slug') : undefined}>
          {(a) => <Input {...a} className="num" value={body.slug} onChange={(e) => setSlug(e.target.value)} />}
        </Field>
        <Segmented
          label="Difficulty"
          value={difficulty}
          onChange={setDifficulty}
          options={[
            { value: 'easy', label: 'Easy' },
            { value: 'medium', label: 'Medium' },
            { value: 'hard', label: 'Hard' },
          ]}
        />
        <Field label="Statement" hint="Markdown, with $math$ in LaTeX.">
          {(a) => <Textarea {...a} rows={10} className="font-mono text-xs leading-5" value={description} onChange={(e) => setDescription(e.target.value)} />}
        </Field>
        <InlineError error={create.error} />
        <Button type="submit" variant="primary" className="self-start" disabled={!parsed.success} pending={create.isPending}>
          Create the draft
        </Button>
      </form>
    </>
  );
}
