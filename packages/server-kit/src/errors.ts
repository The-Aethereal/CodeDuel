import type { ErrorCode } from '@codeduel/shared';

/** An expected failure with a stable code. HTTP handlers map it to a response, sockets to an ack. */
export class DomainError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}
