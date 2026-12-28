'use client';

import { forgotPasswordSchema, resetPasswordSchema, type AuthSession } from '@codeduel/shared';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { InlineError } from '@/components/ui/states';
import { api } from '@/lib/api';
import { setSession } from '@/lib/auth';
import { contactHref, useSite } from '@/lib/site';
import { useAuthProgress } from './auth-scene';

export function ForgotPassword() {
  const site = useSite();
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const parsed = forgotPasswordSchema.safeParse({ email });
  const ask = useMutation({ mutationFn: () => api('/auth/password/forgot', { method: 'POST', body: { email: email.trim() } }) });
  useAuthProgress(ask.isSuccess || parsed.success ? 1 : 0);
  if (site && !site.password_reset) {
    return (
      <p className="text-muted">
        This site cannot send mail yet. <a className="link" href={contactHref(site)}>Write to us</a> and we will help you back in.
      </p>
    );
  }
  if (ask.isSuccess) {
    return (
      <div role="status" className="auth-fields">
        <p>
          If <span className="strong">{email.trim()}</span> has an account, a link is on its way. It works for 30 minutes.
        </p>
        <p className="text-muted">Nothing after a few minutes? Look in the spam folder, or check that this is the address you signed up with.</p>
        <Button onClick={() => ask.reset()}>Use another address</Button>
      </div>
    );
  }
  return (
    <form
      noValidate
      className="auth-fields"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (parsed.success) ask.mutate();
      }}
    >
      <Field label="Email" hint="The address you signed up with." error={touched ? parsed.error?.issues[0]?.message : undefined}>
        {(a) => <Input {...a} type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />}
      </Field>
      <InlineError error={ask.error} />
      <Button type="submit" variant="primary" size="lg" pending={ask.isPending}>
        Send me a link
      </Button>
      <p className="auth-other">
        Remembered it? <Link href="/login">Sign in</Link>
      </p>
    </form>
  );
}

/** The token follows the #, which browsers never send to a server. */
const readToken = () => window.location.hash.slice(1);
const onHash = (run: () => void) => {
  window.addEventListener('hashchange', run);
  return () => window.removeEventListener('hashchange', run);
};

export function ResetPassword() {
  const router = useRouter();
  const token = useSyncExternalStore(onHash, readToken, () => null);
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const parsed = resetPasswordSchema.safeParse({ token, new_password: password });
  const issue = parsed.error?.issues.find((i) => i.path[0] === 'new_password')?.message;
  const save = useMutation({
    mutationFn: () => api<AuthSession>('/auth/password/reset', { method: 'POST', body: { token, new_password: password } }),
    onSuccess: (session) => {
      setSession(session, true);
      router.replace('/problems');
    },
  });
  useAuthProgress(parsed.success ? 1 : 0);
  if (token !== null && parsed.error?.issues.some((i) => i.path[0] === 'token')) {
    return (
      <div className="auth-fields">
        <p>This link is not complete. Open it from the mail again, or ask for a new one.</p>
        <ButtonLink variant="primary" size="lg" href="/forgot">
          Ask for a new link
        </ButtonLink>
      </div>
    );
  }
  return (
    <form
      noValidate
      className="auth-fields"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (parsed.success) save.mutate();
      }}
    >
      <Field label="New password" hint="At least 8 characters. You will be signed out everywhere else." error={touched ? issue : undefined}>
        {(a) => <Input {...a} type="password" autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />}
      </Field>
      <InlineError error={save.error} />
      <Button type="submit" variant="primary" size="lg" pending={save.isPending || save.isSuccess}>
        Set the password
      </Button>
      {save.isError && (
        <p className="auth-other">
          <Link href="/forgot">Ask for a new link</Link>
        </p>
      )}
    </form>
  );
}
