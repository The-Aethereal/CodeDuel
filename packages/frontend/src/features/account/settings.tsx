'use client';

import { changePasswordSchema, updateMeSchema } from '@codeduel/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { PageHeader } from '@/components/page-header';
import { ShortcutList } from '@/components/shortcuts-sheet';
import { Button, ButtonLink } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field, Input, Segmented, Switch, Textarea } from '@/components/ui/field';
import { InlineError, Skeleton } from '@/components/ui/states';
import { toast } from '@/components/ui/toast';
import { EditorSettings } from '@/features/ide/editor-settings';
import { api } from '@/lib/api';
import { setPreferences, setTheme, usePreferences, useTheme } from '@/lib/preferences';
import { keys, useLogout, useProfile } from '@/lib/queries';
import { useSession } from '@/lib/use-session';
import { SignInMethods, useConnectOutcome, useSignInMethods } from './sign-in-methods';

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-x-10 gap-y-4 border-t border-line py-7 md:grid-cols-[180px_minmax(0,1fr)]">
      <h2 id={id} className="scroll-mt-16 text-sm font-semibold">
        {title}
      </h2>
      <div className="max-w-xl">{children}</div>
    </section>
  );
}

function BioForm({ username, initial }: { username: string; initial: string }) {
  const qc = useQueryClient();
  const [bio, setBio] = useState(initial);
  const save = useMutation({
    mutationFn: () => api('/users/me', { method: 'PATCH', body: { bio: bio.trim() || null } }),
    onSuccess: () => {
      toast.success('Bio saved');
      void qc.invalidateQueries({ queryKey: keys.profile(username) });
    },
  });
  const valid = updateMeSchema.safeParse({ bio }).success;
  return (
    <form
      className="flex flex-col items-start gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) save.mutate();
      }}
    >
      <Field className="w-full" label="Bio" hint={`${bio.length} of 280 characters. Shown on your profile.`} error={valid ? undefined : 'Keep it to 280 characters.'}>
        {(a) => <Textarea {...a} value={bio} onChange={(e) => setBio(e.target.value)} />}
      </Field>
      <Button type="submit" pending={save.isPending} disabled={!valid || bio === initial}>
        Save bio
      </Button>
      <InlineError error={save.error} />
    </form>
  );
}

function PasswordForm() {
  const methods = useSignInMethods();
  // Accounts made through a provider have none until they set one here.
  const has = methods.data?.has_password ?? true;
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const change = useMutation({
    mutationFn: () => api('/auth/password', { method: 'POST', body: { ...(has && { current_password: current }), new_password: next } }),
    onSuccess: () => {
      setCurrent('');
      setNext('');
      toast.success(has ? 'Password changed' : 'Password set');
      void methods.refetch();
    },
  });
  const issue = next ? changePasswordSchema.shape.new_password.safeParse(next).error?.issues[0]?.message : undefined;
  return (
    <form
      className="flex flex-col items-start gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if ((current || !has) && next && !issue) change.mutate();
      }}
    >
      {has ? (
        <Field className="w-full max-w-xs" label="Current password">
          {(a) => <Input {...a} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />}
        </Field>
      ) : (
        <p className="text-sm text-muted">Your account has no password yet. Set one to sign in without another account as well.</p>
      )}
      <Field className="w-full max-w-xs" label="New password" error={issue}>
        {(a) => <Input {...a} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />}
      </Field>
      <Button type="submit" pending={change.isPending} disabled={(has && !current) || !next || !!issue}>
        {has ? 'Change password' : 'Set a password'}
      </Button>
      <InlineError error={change.error} />
    </form>
  );
}

function Account() {
  const { user, status } = useSession();
  const profile = useProfile(user?.username ?? '');
  const logout = useLogout();
  const [confirm, setConfirm] = useState(false);
  if (status === 'loading') return <Skeleton className="h-24" />;
  if (!user) {
    return (
      <div className="flex flex-col items-start gap-3 text-sm text-muted">
        <p>You are not signed in. Everything below is saved in this browser.</p>
        <ButtonLink href="/login?next=/settings">Sign in</ButtonLink>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-8">
      <dl className="grid grid-cols-[90px_1fr] gap-y-1 text-sm">
        <dt className="text-faint">Username</dt>
        <dd>{user.username}</dd>
        <dt className="text-faint">Email</dt>
        <dd>{user.email}</dd>
      </dl>
      {profile.data ? <BioForm username={user.username} initial={profile.data.user.bio ?? ''} /> : profile.error ? <InlineError error={profile.error} /> : <Skeleton className="h-28" />}
      <SignInMethods />
      <PasswordForm />
      <div>
        <p className="mb-2 text-sm text-muted">Signs out every browser and device, this one included.</p>
        <Button variant="danger" onClick={() => setConfirm(true)}>
          Sign out everywhere
        </Button>
        <ConfirmDialog
          open={confirm}
          onClose={() => setConfirm(false)}
          onConfirm={() => logout.mutate(true, { onSuccess: () => toast.success('Signed out everywhere'), onError: (e) => toast.error('Only this browser was signed out', e), onSettled: () => setConfirm(false) })}
          pending={logout.isPending}
          danger
          title="Sign out everywhere?"
          body="Every open session ends, and you have to sign in again."
          confirm="Sign out everywhere"
        />
      </div>
    </div>
  );
}

export function Settings() {
  const theme = useTheme();
  const prefs = usePreferences();
  const { user } = useSession();
  useConnectOutcome();
  return (
    <div className="page">
      <PageHeader title="Settings" />
      <Section id="account" title="Account">
        <Account />
      </Section>
      <Section id="appearance" title="Appearance and sound">
        <div className="flex flex-col gap-5">
          <Segmented
            label="Theme"
            value={theme.choice}
            onChange={setTheme}
            options={[
              { value: 'dark', label: 'Dark' },
              { value: 'light', label: 'Light' },
              { value: 'system', label: 'Match my system' },
            ]}
          />
          <Switch label="Sound when a match is found" hint="Two short tones, so you can wait in another tab." checked={prefs.sound} onChange={(sound) => setPreferences({ sound })} />
        </div>
      </Section>
      <Section id="editor" title="Editor">
        <EditorSettings />
      </Section>
      <Section id="shortcuts" title="Keyboard shortcuts">
        <ShortcutList hideAdmin={user?.role !== 'admin'} />
      </Section>
    </div>
  );
}
