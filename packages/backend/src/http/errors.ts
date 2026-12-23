import { Prisma } from '@codeduel/database';
import { DomainError, type Logger } from '@codeduel/server-kit';
import type { ApiErrorBody, ErrorCode } from '@codeduel/shared';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

type Details = NonNullable<ApiErrorBody['error']['details']>;

/** Input that is well-formed on its own but wrong in context; reported per field like schema errors. */
export class FieldError extends DomainError {
  constructor(
    readonly path: string,
    message: string,
    code: ErrorCode = 'VALIDATION',
    status = 400,
  ) {
    super(code, message, status);
  }
}

export const notFound = (what: string) => new DomainError('NOT_FOUND', `${what} not found`, 404);

interface Mapped { status: number; code: ErrorCode; message: string; details?: Details }

function mapError(err: unknown): Mapped | null {
  if (err instanceof FieldError) {
    return { status: err.status, code: err.code, message: err.message, details: [{ path: err.path, message: err.message }] };
  }
  if (err instanceof DomainError) return { status: err.status, code: err.code, message: err.message };
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return { status: 400, code: 'VALIDATION', message: 'Some fields are invalid', details };
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return { status: 409, code: 'CONFLICT', message: 'That already exists' };
    // No connection or transaction slot in time: the database is overloaded, and trying again is right.
    if (err.code === 'P2024' || err.code === 'P2028') return { status: 503, code: 'UNAVAILABLE', message: 'The server is busy, please try again' };
    if (err.code === 'P2025') return { status: 404, code: 'NOT_FOUND', message: 'Not found' };
    return null;
  }
  // body-parser and the router attach a client-error status to what they throw.
  const status = (err as { status?: unknown } | null)?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    const message = status === 413 ? 'The request body is too large' : 'The request could not be parsed';
    return { status, code: 'VALIDATION', message };
  }
  return null;
}

export const errorHandler = (log: Logger): ErrorRequestHandler => (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const e = mapError(err) ?? { status: 500, code: 'INTERNAL' as const, message: 'Something went wrong on our side' };
  if (e.status >= 500) (req.log ?? log).error({ err }, 'request failed');
  const body: ApiErrorBody = {
    error: { code: e.code, message: e.message, ...(e.details ? { details: e.details } : {}), request_id: String(req.id) },
  };
  res.status(e.status).json(body);
};

export const notFoundHandler: RequestHandler = (_req, _res, next) => next(notFound('Route'));
