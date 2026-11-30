import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { LoggerService } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { NotificationType, ReactionType } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { publicUserSelect } from '../users/user.select';
import { NOTIFICATION_CREATED } from './notifications.constants';

export type NotifyInput = {
  type: NotificationType;
  recipientId: string;
  actorId: string;
  postId: string;
  commentId?: string;
  reactionType?: ReactionType;
};

const notificationSelect = {
  id: true,
  type: true,
  isRead: true,
  reactionType: true,
  postId: true,
  commentId: true,
  recipientId: true,
  createdAt: true,
  actor: { select: publicUserSelect },
};

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
    @Inject(WINSTON_MODULE_NEST_PROVIDER) private readonly logger: LoggerService,
  ) {}

  // Called by the posts/comments/reactions code. It never throws:
  // a failed notification must not break the comment or reaction itself.
  async notify(input: NotifyInput) {
    // Never notify people about their own actions
    if (input.recipientId === input.actorId) return null;

    try {
      const notification = await this.save(input);
      this.events.emit(NOTIFICATION_CREATED, notification);
      return notification;
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to create notification: ${reason}`,
        undefined,
        'Notifications',
      );
      return null;
    }
  }

  async findAll(userId: string, query: PaginationQueryDto) {
    const items = await this.prisma.notification.findMany({
      where: { recipientId: userId },
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: notificationSelect,
    });

    const hasMore = items.length > query.limit;
    const data = hasMore ? items.slice(0, query.limit) : items;

    return {
      data,
      nextCursor: hasMore ? data[data.length - 1].id : null,
    };
  }

  async unreadCount(userId: string) {
    const count = await this.prisma.notification.count({
      where: { recipientId: userId, isRead: false },
    });
    return { count };
  }

  async markRead(id: string, userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { id, recipientId: userId },
      data: { isRead: true },
    });
    if (result.count === 0) throw new NotFoundException('Notification not found');
    return { message: 'Marked as read' };
  }

  async markAllRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { recipientId: userId, isRead: false },
      data: { isRead: true },
    });
    return { updated: result.count };
  }

  private async save(input: NotifyInput) {
    // Changing or re-adding a reaction refreshes the old notification
    // instead of creating a new one every time.
    if (input.type === NotificationType.POST_REACTION) {
      const existing = await this.prisma.notification.findFirst({
        where: {
          type: NotificationType.POST_REACTION,
          recipientId: input.recipientId,
          actorId: input.actorId,
          postId: input.postId,
        },
        select: { id: true },
      });

      if (existing) {
        return this.prisma.notification.update({
          where: { id: existing.id },
          data: {
            reactionType: input.reactionType,
            isRead: false,
            createdAt: new Date(),
          },
          select: notificationSelect,
        });
      }
    }

    return this.prisma.notification.create({
      data: {
        type: input.type,
        recipientId: input.recipientId,
        actorId: input.actorId,
        postId: input.postId,
        commentId: input.commentId,
        reactionType: input.reactionType,
      },
      select: notificationSelect,
    });
  }
}