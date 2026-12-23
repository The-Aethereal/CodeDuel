/** Accounts elsewhere that people can sign in with, in the order the buttons appear. */
export const PROVIDERS = [
  { id: 'google', name: 'Google' },
  { id: 'github', name: 'GitHub' },
  { id: 'discord', name: 'Discord' },
  { id: 'gitlab', name: 'GitLab' },
] as const;
export type ProviderId = (typeof PROVIDERS)[number]['id'];
export const providerName = (id: string) => PROVIDERS.find((p) => p.id === id)?.name ?? 'The provider';

/** Why a sign-in through a provider ended on the login or settings page again. */
export const OAUTH_ERRORS = {
  cancelled: 'was cancelled. Nothing has changed.',
  expired: 'took too long, or was finished in another browser. Please try again.',
  failed: 'did not work this time. Please try again.',
  banned: 'worked, but this account is suspended.',
  no_email: 'did not share a verified email address. Verify it there first, or sign up with a password.',
  email_taken: 'uses an email that already has an account here. Sign in with your password, then connect it under Settings.',
  in_use: 'is already connected to another CodeDuel account.',
} as const;
export type OAuthErrorCode = keyof typeof OAUTH_ERRORS;

export interface PendingSignup { provider: ProviderId; email: string; suggested_username: string; next: string }
export interface SignInMethods { has_password: boolean; providers: { id: ProviderId; connected_as: string | null }[] }
