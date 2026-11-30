import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { CloudinaryService } from '../media/cloudinary.service';
import { PrismaService } from '../prisma/prisma.service';
import { publicUserSelect } from '../users/user.select';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';

const postInclude = {
  author: { select: publicUserSelect },
  images: { select: { id: true, url: true } },
  _count: { select: { comments: true, reactions: true } },
};

@Injectable()
export class PostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async create(
    authorId: string,
    dto: CreatePostDto,
    files: Express.Multer.File[] = [],
  ) {
    const content = dto.content?.trim() ?? '';

    if (!content && files.length === 0) {
      throw new BadRequestException(
        'A post needs some text or at least one image',
      );
    }

    const uploaded = await this.cloudinary.uploadImages(files);

    try {
      return await this.prisma.post.create({
        data: {
          content,
          authorId,
          images: { create: uploaded },
        },
        include: postInclude,
      });
    } catch (error) {
      await this.cloudinary.deleteImages(uploaded.map((u) => u.publicId));
      throw error;
    }
  }

  async findAll(query: PaginationQueryDto, authorId?: string) {
    const items = await this.prisma.post.findMany({
      where: authorId ? { authorId } : undefined,
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: postInclude,
    });

    const hasMore = items.length > query.limit;
    const data = hasMore ? items.slice(0, query.limit) : items;

    return {
      data,
      nextCursor: hasMore ? data[data.length - 1].id : null,
    };
  }

  async findOne(id: string) {
    const post = await this.prisma.post.findUnique({
      where: { id },
      include: postInclude,
    });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }

  async update(id: string, userId: string, dto: UpdatePostDto) {
    await this.assertOwner(id, userId);
    return this.prisma.post.update({
      where: { id },
      data: { content: dto.content },
      include: postInclude,
    });
  }

  async remove(id: string, userId: string) {
    const post = await this.assertOwner(id, userId);
    await this.prisma.post.delete({ where: { id } });
    await this.cloudinary.deleteImages(post.images.map((i) => i.publicId));
    return { message: 'Post deleted successfully' };
  }

  private async assertOwner(postId: string, userId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { authorId: true, images: { select: { publicId: true } } },
    });
    if (!post) throw new NotFoundException('Post not found');
    if (post.authorId !== userId) {
      throw new ForbiddenException('You can only modify your own posts');
    }
    return post;
  }
}