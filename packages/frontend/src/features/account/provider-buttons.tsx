'use client';

import { DiscordLogo, GithubLogo, GitlabLogo, GoogleLogo, type Icon } from '@phosphor-icons/react';
import { OAUTH_ERRORS, providerName, type OAuthErrorCode, type ProviderId } from '@codeduel/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { InlineError } from '@/components/ui/states';
import { api } from '@/lib/api';
import { safeNext } from '@/lib/format';

export const PROVIDER_ICON: Record<ProviderId, Icon> = { google: GoogleLogo, github: GithubLogo, discord: DiscordLogo, gitlab: GitlabLogo };

/** Sends the browser to the provider; the API brings it back. */
export const useProviderRedirect = () =>
  useMutation({
    mutationFn: ({ provider, ...body }: { provider: ProviderId; next?: string; link?: boolean }) => api<{ url: string }>(`/auth/oauth/${provider}/start`, { method: 'POST', body }),
    onSuccess: ({ url }) => window.location.assign(url),
  });

/** What went wrong at the provider, from the address the API sent us back to. */
export function ProviderError() {
  const params = useSearchParams();
  const code = params.get('error');
  if (!code || !(code in OAUTH_ERRORS)) return null;
  return (
    <p role="alert" className="auth-alert">
      Signing in with {providerName(params.get('provider') ?? '')} {OAUTH_ERRORS[code as OAuthErrorCode]}
    </p>
  );
}

export function ProviderButtons() {
  const next = useSearchParams().get('next');
  const { data } = useQuery({ queryKey: ['auth', 'providers'], queryFn: () => api<ProviderId[]>('/auth/providers'), staleTime: Infinity });
  const go = useProviderRedirect();
  if (!data?.length) return null;
  return (
    <div className="auth-providers">
      <div className={data.length > 2 ? 'grid grid-cols-2 gap-2.5' : 'grid gap-2.5'}>
        {data.map((id) => {
          const Logo = PROVIDER_ICON[id];
          return (
            <Button key={id} size="lg" icon={<Logo size={20} weight="fill" aria-hidden />} pending={(go.isPending || go.isSuccess) && go.variables.provider === id} disabled={go.isPending || go.isSuccess} onClick={() => go.mutate({ provider: id, next: safeNext(next) })}>
              {/* Two fit side by side once the shared words are left to screen readers. */}
              <span className={data.length > 2 ? 'sr-only' : undefined}>Continue with </span>
              {providerName(id)}
            </Button>
          );
        })}
      </div>
      <InlineError error={go.error} />
      <p className="auth-or">or</p>
    </div>
  );
}
