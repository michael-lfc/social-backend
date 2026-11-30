import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { NotificationType } from '../generated/prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { publicUserSelect } from '../users/user.select';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';

const commentInclude = {
  author: { select: publicUserSelect },
  _count: { select: { replies: true } },
};

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(postId: string, authorId: string, dto: CreateCommentDto) {
    const post = await this.assertPostExists(postId);

    let parentAuthorId: string | null = null;

    if (dto.parentId) {
      const parent = await this.prisma.comment.findUnique({
        where: { id: dto.parentId },
        select: { postId: true, parentId: true, authorId: true },
      });

      if (!parent || parent.postId !== postId) {
        throw new NotFoundException('Parent comment not found on this post');
      }
      if (parent.parentId) {
        throw new BadRequestException(
          'Replies can only be added to top-level comments',
        );
      }
      parentAuthorId = parent.authorId;
    }

    const comment = await this.prisma.comment.create({
      data: {
        content: dto.content,
        postId,
        authorId,
        parentId: dto.parentId,
      },
      include: commentInclude,
    });

    // A reply notifies the author of the comment being replied to
    if (parentAuthorId) {
      await this.notifications.notify({
        type: NotificationType.COMMENT_REPLY,
        recipientId: parentAuthorId,
        actorId: authorId,
        postId,
        commentId: comment.id,
      });
    }

    // The post author is notified too, unless they were just notified above
    if (post.authorId !== parentAuthorId) {
      await this.notifications.notify({
        type: NotificationType.POST_COMMENT,
        recipientId: post.authorId,
        actorId: authorId,
        postId,
        commentId: comment.id,
      });
    }

    return comment;
  }

  async findForPost(postId: string, query: PaginationQueryDto) {
    await this.assertPostExists(postId);
    return this.paginate({ postId, parentId: null }, query);
  }

  async findReplies(commentId: string, query: PaginationQueryDto) {
    const parent = await this.prisma.comment.findUnique({
      where: { id: commentId },
      select: { id: true },
    });
    if (!parent) throw new NotFoundException('Comment not found');

    return this.paginate({ parentId: commentId }, query);
  }

  async update(id: string, userId: string, dto: UpdateCommentDto) {
    const comment = await this.getComment(id);
    if (comment.authorId !== userId) {
      throw new ForbiddenException('You can only edit your own comments');
    }

    return this.prisma.comment.update({
      where: { id },
      data: { content: dto.content },
      include: commentInclude,
    });
  }

  async remove(id: string, userId: string) {
    const comment = await this.getComment(id);

    const isCommentAuthor = comment.authorId === userId;
    const isPostAuthor = comment.post.authorId === userId;

    if (!isCommentAuthor && !isPostAuthor) {
      throw new ForbiddenException(
        'Only the comment author or the post author can delete this comment',
      );
    }

    await this.prisma.comment.delete({ where: { id } });
    return { message: 'Comment deleted successfully' };
  }

  private async paginate(
    where: { postId?: string; parentId: string | null },
    query: PaginationQueryDto,
  ) {
    const items = await this.prisma.comment.findMany({
      where,
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: commentInclude,
    });

    const hasMore = items.length > query.limit;
    const data = hasMore ? items.slice(0, query.limit) : items;

    return {
      data,
      nextCursor: hasMore ? data[data.length - 1].id : null,
    };
  }

  private async getComment(id: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id },
      select: { authorId: true, post: { select: { authorId: true } } },
    });
    if (!comment) throw new NotFoundException('Comment not found');
    return comment;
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