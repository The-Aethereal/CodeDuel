export const TRUNCATED = '\n... (truncated)';

/**
 * Makes program output safe to store and show: at most `maxBytes` of UTF-8, invalid sequences
 * replaced, and no NUL bytes, which Postgres text columns reject.
 */
export function clip(data: Buffer | string, maxBytes: number): string {
  const bytes = typeof data === 'string' ? Buffer.from(data) : data;
  if (bytes.length <= maxBytes) return bytes.toString('utf8').replaceAll('\0', '');
  // Step back to a character boundary: continuation bytes look like 10xxxxxx.
  let end = maxBytes;
  while (end > 0 && end > maxBytes - 4 && (bytes[end]! & 0xc0) === 0x80) end--;
  return bytes.subarray(0, end).toString('utf8').replaceAll('\0', '') + TRUNCATED;
}
