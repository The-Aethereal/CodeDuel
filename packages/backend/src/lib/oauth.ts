import { createHash } from 'node:crypto';
import { PROVIDERS, type ProviderId } from '@codeduel/shared';
import type { Config } from '../config';

export interface OAuthProfile {
  subject: string;
  /** Only an address the provider has verified; otherwise null. */
  email: string | null;
  name: string;
}
interface Provider {
  authorize: string;
  token: string;
  scope: string;
  profile: (get: (url: string) => Promise<Json>) => Promise<OAuthProfile>;
}
type Json = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

const PROVIDER: Record<ProviderId, Provider> = {
  google: {
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    scope: 'openid email profile',
    async profile(get) {
      const p = await get('https://openidconnect.googleapis.com/v1/userinfo');
      return { subject: str(p.sub), email: p.email_verified === true ? str(p.email) : null, name: str(p.name) || str(p.email).split('@')[0]! };
    },
  },
  github: {
    authorize: 'https://github.com/login/oauth/authorize',
    token: 'https://github.com/login/oauth/access_token',
    scope: 'read:user user:email',
    async profile(get) {
      const p = await get('https://api.github.com/user');
      // The address on the profile is whatever the user typed; only this list says what is verified.
      const emails = (await get('https://api.github.com/user/emails')) as unknown as Json[];
      const email = Array.isArray(emails) ? emails.find((e) => e.primary === true && e.verified === true) : undefined;
      return { subject: str(p.id), email: email ? str(email.email) : null, name: str(p.login) };
    },
  },
  discord: {
    authorize: 'https://discord.com/oauth2/authorize',
    token: 'https://discord.com/api/oauth2/token',
    scope: 'identify email',
    async profile(get) {
      const p = await get('https://discord.com/api/users/@me');
      return { subject: str(p.id), email: p.verified === true ? str(p.email) : null, name: str(p.username) };
    },
  },
  gitlab: {
    authorize: 'https://gitlab.com/oauth/authorize',
    token: 'https://gitlab.com/oauth/token',
    scope: 'openid email profile',
    async profile(get) {
      const p = await get('https://gitlab.com/oauth/userinfo');
      return { subject: str(p.sub), email: p.email_verified === true ? str(p.email) : null, name: str(p.nickname) || str(p.name) };
    },
  },
};

const credentials = (config: Config, id: ProviderId) => {
  const key = id.toUpperCase() as Uppercase<ProviderId>;
  const [client_id, client_secret] = [config[`${key}_CLIENT_ID`], config[`${key}_CLIENT_SECRET`]];
  return client_id && client_secret ? { client_id, client_secret } : null;
};
export const enabledProviders = (config: Config): ProviderId[] => PROVIDERS.map((p) => p.id).filter((id) => credentials(config, id));

const redirectUri = (config: Config, id: ProviderId) => `${config.PUBLIC_API_URL || config.WEB_ORIGIN[0]}/api/auth/oauth/${id}/callback`;
const at = (config: Config, url: string) => (config.oauthTestBase ? `${config.oauthTestBase}/${url.replace('https://', '')}` : url);

export function authorizeUrl(config: Config, id: ProviderId, state: string, verifier: string): string {
  const url = new URL(at(config, PROVIDER[id].authorize));
  url.search = new URLSearchParams({
    client_id: credentials(config, id)!.client_id, redirect_uri: redirectUri(config, id), response_type: 'code', scope: PROVIDER[id].scope, state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
  }).toString();
  return url.href;
}

/** Trades the code for the visitor's profile. The provider's own tokens are used once and never stored. */
export async function fetchProfile(config: Config, id: ProviderId, code: string, verifier: string): Promise<OAuthProfile> {
  const request = async (url: string, init: RequestInit): Promise<Json> => {
    const res = await fetch(at(config, url), { ...init, redirect: 'error', signal: AbortSignal.timeout(8_000) });
    if (!res.ok) throw new Error(`${id} answered ${res.status} at ${new URL(url).pathname}`);
    return (await res.json()) as Json;
  };
  const headers = { Accept: 'application/json', 'User-Agent': 'CodeDuel' };
  const token = await request(PROVIDER[id].token, {
    method: 'POST', headers,
    body: new URLSearchParams({ ...credentials(config, id)!, code, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: redirectUri(config, id) }),
  });
  // GitHub reports a bad code with status 200.
  if (!str(token.access_token)) throw new Error(`${id} refused the code: ${str(token.error)}`);
  const profile = await PROVIDER[id].profile((url) => request(url, { headers: { ...headers, Authorization: `Bearer ${str(token.access_token)}` } }));
  if (!profile.subject) throw new Error(`${id} sent no account id`);
  return { ...profile, email: profile.email?.toLowerCase() || null };
}
