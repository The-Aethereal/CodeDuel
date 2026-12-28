'use client';

import { Eye, EyeSlash } from '@phosphor-icons/react';
import { loginSchema, signupSchema } from '@codeduel/shared';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { InlineError } from '@/components/ui/states';
import { ApiError } from '@/lib/api';
import { safeNext } from '@/lib/format';
import { useAuthMutation } from '@/lib/queries';
import { useSite } from '@/lib/site';
import { useSession } from '@/lib/use-session';
import { useAuthProgress } from './auth-scene';

type Values = Record<string, string>;
const FIELDS = {
  login: [
    { name: 'identifier', label: 'Email or username', autoComplete: 'username', hint: undefined },
    { name: 'password', label: 'Password', autoComplete: 'current-password', hint: undefined },
  ],
  signup: [
    { name: 'email', label: 'Email', autoComplete: 'email', hint: 'Used to sign in. Never shown to other players.' },
    { name: 'username', label: 'Username', autoComplete: 'username', hint: '3 to 20 letters, digits or underscores. This is what opponents see.' },
    { name: 'password', label: 'Password', autoComplete: 'new-password', hint: 'At least 8 characters.' },
  ],
};

export function AuthForm({ kind }: { kind: 'login' | 'signup' }) {
  const router = useRouter();
  const next = useSearchParams().get('next');
  const { status } = useSession();
  const auth = useAuthMutation(kind);
  const [values, setValues] = useState<Values>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [reveal, setReveal] = useState(false);
  const fields = FIELDS[kind];
  const all = Object.fromEntries(fields.map((f) => [f.name, values[f.name] ?? '']));
  const parsed = kind === 'login' ? loginSchema.safeParse(all) : signupSchema.safeParse(all);
  const local = new Map(parsed.success ? [] : parsed.error.issues.map((i) => [String(i.path[0]), i.message]));
  const remote = auth.error instanceof ApiError ? new Map(auth.error.details.map((d) => [d.path, d.message])) : new Map<string, string>();
  useAuthProgress(auth.isError ? 0 : fields.filter((f) => all[f.name] && !local.has(f.name)).length / fields.length);
  const errorFor = (name: string) => (touched[name] ? local.get(name) : undefined) ?? remote.get(name);

  useEffect(() => {
    // Also covers someone who opens this page while signed in, or signs in from another tab.
    if (status === 'authenticated') router.replace(safeNext(next));
  }, [status, next, router]);

  const canReset = useSite()?.password_reset;
  const other = kind === 'login' ? 'signup' : 'login';
  return (
    <form
      noValidate
      className="auth-fields"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(Object.fromEntries(fields.map((f) => [f.name, true])));
        if (parsed.success) auth.mutate(parsed.data);
        else e.currentTarget.querySelector<HTMLInputElement>(`[name="${[...local.keys()][0]}"]`)?.focus();
      }}
    >
      {fields.map((f, i) => (
        <Field key={f.name} label={f.label} hint={f.hint} error={errorFor(f.name)}>
          {(a) => (
            <div className="relative">
              <Input
                {...a}
                name={f.name}
                type={f.name === 'password' ? (reveal ? 'text' : 'password') : f.name === 'email' ? 'email' : 'text'}
                autoComplete={f.autoComplete}
                autoCapitalize="none"
                spellCheck={false}
                autoFocus={i === 0}
                value={values[f.name] ?? ''}
                onChange={(e) => {
                  setValues((v) => ({ ...v, [f.name]: e.target.value }));
                  if (auth.isError) auth.reset();
                }}
                onBlur={() => values[f.name] && setTouched((t) => ({ ...t, [f.name]: true }))}
                className={f.name === 'password' ? 'pr-11' : undefined}
              />
              {f.name === 'password' && (
                <IconButton size="sm" label={reveal ? 'Hide the password' : 'Show the password'} onClick={() => setReveal(!reveal)} className="auth-reveal">
                  {reveal ? <EyeSlash size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
                </IconButton>
              )}
            </div>
          )}
        </Field>
      ))}
      {remote.size === 0 && <InlineError error={auth.error} />}
      <Button type="submit" variant="primary" size="lg" pending={auth.isPending || status === 'authenticated'}>
        {kind === 'login' ? 'Sign in' : 'Create account'}
      </Button>
      {kind === 'login' && canReset && (
        <p className="auth-other">
          <Link href="/forgot">Forgot your password?</Link>
        </p>
      )}
      <p className="auth-other">
        {kind === 'login' ? 'New here?' : 'Already have an account?'}{' '}
        <Link href={`/${other}${next ? `?next=${encodeURIComponent(next)}` : ''}`}>
          {kind === 'login' ? 'Create an account' : 'Sign in'}
        </Link>
      </p>
    </form>
  );
}
