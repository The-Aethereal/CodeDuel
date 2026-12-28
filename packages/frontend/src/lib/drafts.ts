import { LANGUAGES, type LanguageId } from '@codeduel/shared';
import { readLocal, writeLocal } from './storage';

/** `scope` is a problem slug, or `duel:CODE` so old practice code never leaks into a live duel. */
const key = (scope: string, language: LanguageId) => `cd-draft:${scope}:${language}`;

export const loadDraft = (scope: string, language: LanguageId) =>
  readLocal(key(scope, language)) ?? LANGUAGES[language].template;

/** Copies a draft to another scope unless something is written there already. */
export function keepDraft(from: string, to: string, language: LanguageId): void {
  const source = readLocal(key(from, language));
  if (source !== null && readLocal(key(to, language)) === null) writeLocal(key(to, language), source);
}

export function saveDraft(scope: string, language: LanguageId, source: string): void {
  // An untouched template is not a draft; dropping it lets template updates reach the user.
  writeLocal(key(scope, language), source === LANGUAGES[language].template ? null : source);
}
