import type { z } from 'zod';
import type { createRunSchema } from './schemas';

/** A validated run request (defaults applied). */
export type CreateRunPayload = z.output<typeof createRunSchema>;
