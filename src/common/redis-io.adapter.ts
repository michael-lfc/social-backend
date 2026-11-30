import { Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import type { ServerOptions } from 'socket.io';

// Lets several server instances share one set of WebSocket "rooms" through Redis,
// so a notification created on one instance reaches a user connected to another.
export class RedisIoAdapter extends IoAdapter {
  // Not called "logger": the base class already has a property with that name
  private readonly redisLogger = new Logger(RedisIoAdapter.name);
  private adapterConstructor?: ReturnType<typeof createAdapter>;

  connectToRedis(url: string) {
    const pubClient = new Redis(url);
    const subClient = pubClient.duplicate();

    pubClient.on('error', (err) =>
      this.redisLogger.error(`Redis (publish) error: ${err.message}`),
    );
    subClient.on('error', (err) =>
      this.redisLogger.error(`Redis (subscribe) error: ${err.message}`),
    );

    this.adapterConstructor = createAdapter(pubClient, subClient);
    this.redisLogger.log('Socket.IO is using the Redis adapter');
  }

  createIOServer(port: number, options?: ServerOptions) {
    const server = super.createIOServer(port, options);

    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor);
    }

    return server;
  }
}
