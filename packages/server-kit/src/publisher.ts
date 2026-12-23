import type { ServerToClientEvents } from '@codeduel/shared';

/** The API publishes through Socket.IO, the judge through the Redis emitter; the domain cares about neither. */
export type Publish = <E extends keyof ServerToClientEvents>(
  room: string | string[],
  event: E,
  ...payload: Parameters<ServerToClientEvents[E]>
) => void;
