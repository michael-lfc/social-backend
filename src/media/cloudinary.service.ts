import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { Readable } from 'stream';

export type UploadedImage = { url: string; publicId: string };

@Injectable()
export class CloudinaryService {
  constructor(config: ConfigService) {
    cloudinary.config({
      cloud_name: config.getOrThrow<string>('cloudinary.cloudName'),
      api_key: config.getOrThrow<string>('cloudinary.apiKey'),
      api_secret: config.getOrThrow<string>('cloudinary.apiSecret'),
      secure: true,
    });
  }

  uploadImage(
    file: Express.Multer.File,
    folder = 'social-app/posts',
  ): Promise<UploadedImage> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: 'image' },
        (error, result?: UploadApiResponse) => {
          if (error || !result) {
            return reject(error ?? new Error('Image upload failed'));
          }
          resolve({ url: result.secure_url, publicId: result.public_id });
        },
      );
      Readable.from(file.buffer).pipe(stream);
    });
  }

  // Uploads all files. If any one fails, the ones that already
  // succeeded are removed so no orphan images are left behind.
  async uploadImages(
    files: Express.Multer.File[],
    folder = 'social-app/posts',
  ): Promise<UploadedImage[]> {
    const results = await Promise.allSettled(
      files.map((file) => this.uploadImage(file, folder)),
    );

    const uploaded = results
      .filter(
        (r): r is PromiseFulfilledResult<UploadedImage> =>
          r.status === 'fulfilled',
      )
      .map((r) => r.value);

    const failed = results.find((r) => r.status === 'rejected');
    if (failed) {
      await this.deleteImages(uploaded.map((u) => u.publicId));
      throw (failed as PromiseRejectedResult).reason;
    }

    return uploaded;
  }

  async deleteImages(publicIds: string[]): Promise<void> {
    await Promise.allSettled(
      publicIds.map((id) => cloudinary.uploader.destroy(id)),
    );
  }
}