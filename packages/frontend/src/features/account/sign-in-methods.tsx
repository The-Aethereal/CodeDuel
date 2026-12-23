'use client';

import { OAUTH_ERRORS, providerName, type OAuthErrorCode, type ProviderId, type SignInMethods as Methods } from '@codeduel/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { InlineError, Skeleton } from '@/components/ui/states';
import { toast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { PROVIDER_ICON, useProviderRedirect } from './provider-buttons';

const KEY = ['auth', 'methods'];
export const useSignInMethods = () => useQuery({ queryKey: KEY, queryFn: () => api<Methods>('/auth/methods') });

/** Reports the outcome of connecting a provider once, then cleans the address. */
export function useConnectOutcome() {
  const params = useSearchParams();
  const router = useRouter();
  const [connected, error, provider] = [params.get('connected'), params.get('error'), params.get('provider')];
  useEffect(() => {
    if (connected) toast.success(`${providerName(connected)} connected`, 'You can use it to sign in from now on.');
    else if (error && error in OAUTH_ERRORS) toast.info(`${providerName(provider ?? '')} is not connected`, `It ${OAUTH_ERRORS[error as OAuthErrorCode]}`);
    else return;
    router.replace('/settings', { scroll: false });
  }, [connected, error, provider, router]);
}

export function SignInMethods() {
  const qc = useQueryClient();
  const methods = useSignInMethods();
  const connect = useProviderRedirect();
  const disconnect = useMutation({
    mutationFn: (id: ProviderId) => api(`/auth/oauth/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      toast.success(`${providerName(id)} disconnected`);
      void qc.invalidateQueries({ queryKey: KEY });
    },
  });
  if (methods.error) return <InlineError error={methods.error} />;
  if (!methods.data) return <Skeleton className="h-20" />;
  if (methods.data.providers.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2 text-sm font-medium">Connected accounts</h3>
      <ul className="divide-y divide-line border-y border-line">
        {methods.data.providers.map(({ id, connected_as }) => {
          const Logo = PROVIDER_ICON[id];
          return (
            <li key={id} className="flex min-h-12 items-center gap-3 py-2">
              <Logo size={18} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm">{providerName(id)}</span>
                <span className="block truncate text-xs text-muted">{connected_as ?? 'Not connected'}</span>
              </span>
              {connected_as === null ? (
                <Button size="sm" aria-label={`Connect ${providerName(id)}`} pending={connect.isPending && connect.variables.provider === id} onClick={() => connect.mutate({ provider: id, link: true })}>
                  Connect
                </Button>
              ) : (
                <Button size="sm" variant="ghost" aria-label={`Disconnect ${providerName(id)}`} pending={disconnect.isPending && disconnect.variables === id} onClick={() => disconnect.mutate(id)}>
                  Disconnect
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <InlineError error={disconnect.error ?? connect.error} className="mt-2" />
    </div>
  );
}
