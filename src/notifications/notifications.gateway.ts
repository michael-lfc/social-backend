import { Inject } from '@nestjs/common';
import type { LoggerService } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { Server, Socket } from 'socket.io';
import type { JwtPayload } from '../auth/types/jwt-payload.type';
import { getAllowedOrigins } from '../config/cors';
import { NOTIFICATION_CREATED } from './notifications.constants';

@WebSocketGateway({
  namespace: '/notifications',
  cors: { origin: getAllowedOrigins(), credentials: true },
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @Inject(WINSTON_MODULE_NEST_PROVIDER) private readonly logger: LoggerService,
  ) {}

  // Every user joins a private room named after their own ID
  async handleConnection(client: Socket) {
    try {
      const token = this.extractToken(client);
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.config.getOrThrow<string>('jwt.accessSecret'),
      });

      client.data.userId = payload.sub;
      await client.join(this.room(payload.sub));

      this.logger.log(`Socket connected: user ${payload.sub}`, 'Gateway');
    } catch {
      client.emit('error', { message: 'Unauthorized' });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    if (client.data.userId) {
      this.logger.log(`Socket disconnected: user ${client.data.userId}`, 'Gateway');
    }
  }

  // Fired by NotificationsService every time a notification is saved
  @OnEvent(NOTIFICATION_CREATED)
  handleNotification(notification: { recipientId: string }) {
    this.server
      .to(this.room(notification.recipientId))
      .emit('notification', notification);
  }

  private room(userId: string) {
    return `user:${userId}`;
  }

  // Token comes from the socket handshake auth object or the Authorization
  // header. It is never read from the URL, because URLs end up in logs.
  private extractToken(client: Socket): string {
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.length > 0) {
      return authToken.replace(/^Bearer\s+/i, '');
    }

    const header = client.handshake.headers.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ')) {
      return header.slice(7);
    }

    throw new Error('No token provided');
  }
}
