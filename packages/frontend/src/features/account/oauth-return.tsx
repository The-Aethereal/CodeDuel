'use client';

import { finishOAuthSchema, providerName, type AuthSession, type PendingSignup } from '@codeduel/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { InlineError, Skeleton } from '@/components/ui/states';
import { api, ApiError } from '@/lib/api';
import { refreshSession, setSession } from '@/lib/auth';
import { safeNext } from '@/lib/format';
import { useAuthProgress } from './auth-scene';

/** The API has set the session cookie; pick the session up and move on. */
export function OAuthReturn() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  useAuthProgress(1);
  useEffect(() => {
    void refreshSession().then((ok) => router.replace(ok ? next : '/login?error=failed'));
  }, [router, next]);
  return (
    <h1 role="status" className="h1 auth-title blink">
      Signing you in.
    </h1>
  );
}

export function ChooseUsername() {
  const router = useRouter();
  const pending = useQuery({ queryKey: ['auth', 'pending'], queryFn: () => api<PendingSignup>('/auth/oauth/pending'), retry: false, staleTime: Infinity, gcTime: 0 });
  const [typed, setTyped] = useState<string | null>(null);
  const username = typed ?? pending.data?.suggested_username ?? '';
  const finish = useMutation({
    mutationFn: () => api<AuthSession>('/auth/oauth/finish', { method: 'POST', body: { username } }),
    onSuccess: (session) => {
      setSession(session, true);
      router.replace(safeNext(pending.data?.next));
    },
  });
  const issue = finishOAuthSchema.safeParse({ username }).error?.issues[0]?.message;
  useAuthProgress(pending.data && !issue && !finish.isError ? 1 : 0);
  if (pending.error) {
    return (
      <div className="grid justify-items-start gap-5">
        <InlineError error={pending.error} />
        <ButtonLink href="/login">Back to sign in</ButtonLink>
      </div>
    );
  }
  if (!pending.data) return <Skeleton className="h-40" />;
  const taken = finish.error instanceof ApiError ? finish.error.details.find((d) => d.path === 'username')?.message : undefined;
  return (
    <form
      noValidate
      className="auth-fields"
      onSubmit={(e) => {
        e.preventDefault();
        if (!issue) finish.mutate();
      }}
    >
      <p className="text-muted">
        {providerName(pending.data.provider)} knows you as {pending.data.email}. Only your username is shown to other players.
      </p>
      <Field label="Username" hint="3 to 20 letters, digits or underscores. It cannot be changed later." error={taken ?? (username ? issue : undefined)}>
        {(a) => (
          <Input
            {...a}
            autoFocus
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(e) => {
              setTyped(e.target.value);
              if (finish.isError) finish.reset();
            }}
          />
        )}
      </Field>
      {!taken && <InlineError error={finish.error} />}
      <Button type="submit" variant="primary" size="lg" disabled={!!issue} pending={finish.isPending || finish.isSuccess}>
        Create account
      </Button>
    </form>
  );
}
