import { DomainError } from '@codeduel/server-kit';

/**
 * PostgreSQL text cannot hold NUL or half a surrogate pair. Without this check such input, wherever it
 * appears in a request, ends as an error of ours instead of the sender's.
 */
export function assertStorable(value: unknown): void {
  if (typeof value === 'string') {
    if (value.includes('\0') || !value.isWellFormed()) throw new DomainError('VALIDATION', 'The text contains a character that cannot be stored', 400);
  } else if (value !== null && typeof value === 'object') {
    for (const v of Object.values(value)) assertStorable(v);
  }
}
