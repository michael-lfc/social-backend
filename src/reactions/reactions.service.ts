import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, ReactionType } from '../generated/prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { publicUserSelect } from '../users/user.select';
import { ListReactionsQueryDto } from './dto/list-reactions-query.dto';

@Injectable()
export class ReactionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  // Adds a reaction, or swaps it if the user already reacted to this post
  async react(postId: string, userId: string, type: ReactionType) {
    const post = await this.assertPostExists(postId);

    const reaction = await this.prisma.reaction.upsert({
      where: { userId_postId: { userId, postId } },
      create: { userId, postId, type },
      update: { type },
      select: { id: true, type: true, postId: true, updatedAt: true },
    });

    await this.notifications.notify({
      type: NotificationType.POST_REACTION,
      recipientId: post.authorId,
      actorId: userId,
      postId,
      reactionType: type,
    });

    return reaction;
  }

  // Safe to call twice: removing a reaction that isn't there does nothing
  async remove(postId: string, userId: string) {
    await this.assertPostExists(postId);
    await this.prisma.reaction.deleteMany({ where: { postId, userId } });
    return { message: 'Reaction removed' };
  }

  async summary(postId: string, userId: string) {
    await this.assertPostExists(postId);

    const [groups, mine] = await Promise.all([
      this.prisma.reaction.groupBy({
        by: ['type'],
        where: { postId },
        _count: { _all: true },
      }),
      this.prisma.reaction.findUnique({
        where: { userId_postId: { userId, postId } },
        select: { type: true },
      }),
    ]);

    const counts = Object.fromEntries(
      Object.values(ReactionType).map((t) => [t, 0]),
    ) as Record<ReactionType, number>;

    for (const group of groups) {
      counts[group.type] = group._count._all;
    }

    const total = Object.values(counts).reduce((sum, n) => sum + n, 0);

    return { total, counts, myReaction: mine?.type ?? null };
  }

  async findUsers(postId: string, query: ListReactionsQueryDto) {
    await this.assertPostExists(postId);

    const items = await this.prisma.reaction.findMany({
      where: { postId, type: query.type },
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        type: true,
        createdAt: true,
        user: { select: publicUserSelect },
      },
    });

    const hasMore = items.length > query.limit;
    const data = hasMore ? items.slice(0, query.limit) : items;

    return {
      data,
      nextCursor: hasMore ? data[data.length - 1].id : null,
    };
  }

  private async assertPostExists(postId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { id: true, authorId: true },
    });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }
}