import type { ClientToServerEvents, ServerToClientEvents } from '@codeduel/shared';
import { createAdapter } from '@socket.io/redis-adapter';
import type { Redis } from 'ioredis';
import { Server, type Socket } from 'socket.io';
import type { Config } from '../config';
import type { AuthUser } from '../lib/tokens';

export interface SocketData {
  user: AuthUser | null;
  /** Codes of the duels this socket watches; needed after a disconnect, when its rooms are gone. */
  duels: string[];
}
export type IoServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
export type IoSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

/**
 * No `connectionStateRecovery`: Socket.IO only supports it with the in-memory and streams adapters,
 * and silently never recovers with this one. The `duel:join` ack carries the full state instead.
 */
export function createIo(config: Config, pub: Redis, sub: Redis): IoServer {
  return new Server({
    adapter: createAdapter(pub, sub, { key: config.socketKey ?? 'socket.io', requestsTimeout: 3_000 }),
    cors: { origin: config.WEB_ORIGIN, credentials: true },
    serveClient: false,
    // Room for a 64 KB snapshot after JSON escaping, and nothing much bigger.
    maxHttpBufferSize: 512 * 1024,
  });
}
