import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { CloudinaryService } from '../media/cloudinary.service';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { publicUserSelect, selfUserSelect } from './user.select';

const AVATAR_FOLDER = 'social-app/avatars';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async getMe(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: selfUserSelect,
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async getPublicProfile(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: publicUserSelect,
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updateMe(id: string, dto: UpdateProfileDto) {
    try {
      return await this.prisma.user.update({
        where: { id },
        data: dto,
        select: selfUserSelect,
      });
    } catch (error) {
      // P2025 = "record to update not found"
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('User not found');
      }
      throw error;
    }
  }

  // Works for both first-time upload and changing an existing picture.
  // The new image is uploaded and saved first; the old one is deleted
  // only after that succeeds, so the user never ends up with nothing.
  async setAvatar(userId: string, file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException(
        'Please attach an image in the "avatar" field',
      );
    }

    const current = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { avatarPublicId: true },
    });
    if (!current) throw new NotFoundException('User not found');

    const uploaded = await this.cloudinary.uploadImage(file, AVATAR_FOLDER);

    try {
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: { avatarUrl: uploaded.url, avatarPublicId: uploaded.publicId },
        select: selfUserSelect,
      });

      if (current.avatarPublicId) {
        await this.cloudinary.deleteImages([current.avatarPublicId]);
      }

      return user;
    } catch (error) {
      await this.cloudinary.deleteImages([uploaded.publicId]);
      throw error;
    }
  }

  async removeAvatar(userId: string) {
    const current = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { avatarPublicId: true },
    });
    if (!current) throw new NotFoundException('User not found');

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: null, avatarPublicId: null },
      select: selfUserSelect,
    });

    if (current.avatarPublicId) {
      await this.cloudinary.deleteImages([current.avatarPublicId]);
    }

    return user;
  }
}