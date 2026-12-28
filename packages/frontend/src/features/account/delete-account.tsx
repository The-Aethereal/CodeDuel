'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import { InlineError, Skeleton } from '@/components/ui/states';
import { toast } from '@/components/ui/toast';
import { api, ApiError } from '@/lib/api';
import { clearSession } from '@/lib/auth';
import { useSignInMethods } from './sign-in-methods';

export function DeleteAccount({ username, admin }: { username: string; admin: boolean }) {
  const methods = useSignInMethods();
  const router = useRouter();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [password, setPassword] = useState('');
  const remove = useMutation({
    mutationFn: () => api('/users/me', { method: 'DELETE', body: { username: typed.trim(), ...(password && { password }) } }),
    onSuccess: () => {
      clearSession(true);
      qc.clear();
      toast.success('Your account is deleted', 'Thank you for playing.');
      router.replace('/');
    },
  });
  if (methods.error) return <InlineError error={methods.error} />;
  if (!methods.data) return <Skeleton className="h-20" />;
  const needsPassword = methods.data.has_password;
  const wrong = remove.error instanceof ApiError ? remove.error.details : [];
  const matches = typed.trim().toLowerCase() === username.toLowerCase();
  const close = () => {
    setOpen(false);
    setTyped('');
    setPassword('');
    remove.reset();
  };
  return (
    <div className="settings-form">
      <p className="text-muted">
        <Link className="link" href="/privacy">
          What we store, and for how long
        </Link>
      </p>
      <h3 className="h3">Delete your account</h3>
      <p className="text-muted">
        Removes your name, email, code, recordings and practice for good. Duels stay in your opponents&rsquo; history without your name.
      </p>
      {admin ? (
        <p>Hand the administrator role over to someone else first.</p>
      ) : (
        <Button variant="danger" onClick={() => setOpen(true)}>
          Delete my account
        </Button>
      )}
      <Dialog
        open={open}
        onClose={close}
        title="Delete your account?"
        footer={
          <>
            <Button onClick={close}>Keep it</Button>
            <Button type="submit" form="delete-account" variant="danger" pending={remove.isPending} disabled={!matches || (needsPassword && !password)}>
              Delete for good
            </Button>
          </>
        }
      >
        <form
          id="delete-account"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (matches && (password || !needsPassword)) remove.mutate();
          }}
        >
          <p className="text-muted">This cannot be undone, and we cannot bring your rating or your code back.</p>
          <Field label={`Type your username, ${username}`} error={wrong.find((d) => d.path === 'username')?.message}>
            {(a) => <Input {...a} autoComplete="off" autoCapitalize="none" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} />}
          </Field>
          {needsPassword && (
            <Field label="Your password" error={wrong.find((d) => d.path === 'password')?.message}>
              {(a) => <Input {...a} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
            </Field>
          )}
          {wrong.length === 0 && <InlineError error={remove.error} />}
        </form>
      </Dialog>
    </div>
  );
}
