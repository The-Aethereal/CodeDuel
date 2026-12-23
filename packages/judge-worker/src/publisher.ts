import type { Publish } from '@codeduel/server-kit';
import { Emitter } from '@socket.io/redis-emitter';
import type { Redis } from 'ioredis';

/** Reaches the browsers through the Socket.IO Redis adapter of whichever API instance holds them. */
export function createPublisher(redis: Redis): Publish {
  const emitter = new Emitter(redis);
  return (room, event, ...payload) => {
    emitter.to(room).emit(event, ...payload);
  };
}
