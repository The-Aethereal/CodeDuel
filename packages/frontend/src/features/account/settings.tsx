'use client';

import { changePasswordSchema, updateMeSchema } from '@codeduel/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { PageHeader } from '@/components/page-header';
import { ThemePicker } from '@/components/theme-picker';
import { ShortcutList } from '@/components/shortcuts-sheet';
import { Button, ButtonLink } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field, Input, Switch, Textarea } from '@/components/ui/field';
import { InlineError, Skeleton } from '@/components/ui/states';
import { toast } from '@/components/ui/toast';
import { EditorSettings } from '@/features/ide/editor-settings';
import { api } from '@/lib/api';
import { setPreferences, usePreferences } from '@/lib/preferences';
import { keys, useLogout, useProfile } from '@/lib/queries';
import { useSession } from '@/lib/use-session';
import { DeleteAccount } from './delete-account';
import { MyReports } from '../report/report';
import { RecordingsSetting } from './recordings';
import { SignInMethods, useConnectOutcome, useSignInMethods } from './sign-in-methods';

const SECTIONS = [
  ['appearance', 'Appearance'],
  ['account', 'Account'],
  ['security', 'Signing in'],
  ['editor', 'Editor'],
  ['sound', 'Sound'],
  ['shortcuts', 'Keyboard shortcuts'],
  ['data', 'Your data'],
] as const;

function Section({ id, note, wide = false, children }: { id: (typeof SECTIONS)[number][0]; note?: string; wide?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="settings-section" data-wide={wide || undefined}>
      <h2 id={id} className="h2">
        {SECTIONS.find(([key]) => key === id)![1]}
      </h2>
      {note && <p className="settings-note">{note}</p>}
      <div className="settings-body">{children}</div>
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
      className="settings-form"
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
      className="settings-form"
      onSubmit={(e) => {
        e.preventDefault();
        if ((current || !has) && next && !issue) change.mutate();
      }}
    >
      {has ? (
        <Field className="w-full max-w-sm" label="Current password">
          {(a) => <Input {...a} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />}
        </Field>
      ) : (
        <p className="text-muted">Your account has no password yet. Set one to sign in without another account as well.</p>
      )}
      <Field className="w-full max-w-sm" label="New password" error={issue}>
        {(a) => <Input {...a} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />}
      </Field>
      <Button type="submit" pending={change.isPending} disabled={(has && !current) || !next || !!issue}>
        {has ? 'Change password' : 'Set a password'}
      </Button>
      <InlineError error={change.error} />
    </form>
  );
}

/** Everything about the account waits for the session, and says so when there is none. */
function Account() {
  const { user, status } = useSession();
  const profile = useProfile(user?.username ?? '');
  if (status === 'loading') return <Skeleton className="h-24" />;
  if (!user) {
    return (
      <div className="settings-form text-muted">
        <p>You are not signed in. Appearance, editor and sound are saved in this browser.</p>
        <ButtonLink variant="primary" href="/login?next=/settings">
          Sign in
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className="grid gap-7">
      <dl className="settings-facts">
        <dt>Username</dt>
        <dd>{user.username}</dd>
        <dt>Email</dt>
        <dd>{user.email}</dd>
      </dl>
      {profile.data ? <BioForm username={user.username} initial={profile.data.user.bio ?? ''} /> : profile.error ? <InlineError error={profile.error} /> : <Skeleton className="h-28" />}
    </div>
  );
}

function Security() {
  const logout = useLogout();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="grid gap-9">
      <SignInMethods />
      <PasswordForm />
      <div className="settings-form">
        <h3 className="h3">Sessions</h3>
        <p className="text-muted">Signs out every browser and device, this one included.</p>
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
  const prefs = usePreferences();
  const { user, status } = useSession();
  useConnectOutcome();
  useEffect(() => {
    // Some sections appear only once the session is known, after the browser has looked for the address's #.
    if (status === 'authenticated' && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [status]);
  return (
    <div className="page">
      <PageHeader title="Settings" />
      <div className="settings">
        <nav aria-label="Settings" className="settings-nav">
          {SECTIONS.filter(([id]) => user || (id !== 'security' && id !== 'data')).map(([id, title]) => (
            <a key={id} href={`#${id}`}>
              {title}
            </a>
          ))}
        </nav>
        <div className="settings-main">
          <Section id="appearance" wide note="Changes at once and stays in this browser.">
            <ThemePicker />
          </Section>
          <Section id="account">
            <Account />
          </Section>
          {user && (
            <Section id="security">
              <Security />
            </Section>
          )}
          <Section id="editor">
            <EditorSettings />
          </Section>
          <Section id="sound">
            <Switch label="Sound when a match is found" hint="Two short tones, so you can wait in another tab." checked={prefs.sound} onChange={(sound) => setPreferences({ sound })} />
          </Section>
          <Section id="shortcuts" wide>
            <ShortcutList hideAdmin={user?.role !== 'admin'} />
          </Section>
          {user && (
            <Section id="data">
              <RecordingsSetting />
              <MyReports />
              <hr className="settings-rule" />
              <DeleteAccount username={user.username} admin={user.role === 'admin'} />
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
