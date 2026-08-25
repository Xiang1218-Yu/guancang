import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as AWS from 'aws-sdk';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { CollectionImage } from '../../entities';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private s3: AWS.S3 | null = null;
  private bucket = '';
  private useS3 = false;
  private readonly uploadDir: string;

  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(CollectionImage)
    private readonly imageRepo: Repository<CollectionImage>,
  ) {
    this.uploadDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }

    const endpoint = this.configService.get<string>('S3_ENDPOINT');
    const accessKey = this.configService.get<string>('S3_ACCESS_KEY');
    const secretKey = this.configService.get<string>('S3_SECRET_KEY');
    this.bucket = this.configService.get<string>('S3_BUCKET') ?? '';
    const region = this.configService.get<string>('S3_REGION') || 'us-east-1';
    const forcePathStyle =
      this.configService.get<string>('S3_FORCE_PATH_STYLE') === 'true';

    if (endpoint && accessKey && secretKey && this.bucket) {
      this.s3 = new AWS.S3({
        endpoint,
        accessKeyId: accessKey,
        secretAccessKey: secretKey,
        region,
        s3ForcePathStyle: forcePathStyle,
        signatureVersion: 'v4',
      });
      this.useS3 = true;
      this.logger.log(`S3 存储已初始化，bucket: ${this.bucket}`);
    } else {
      this.logger.log('S3 未配置，使用本地存储 (uploads/)');
    }
  }

  isS3Enabled(): boolean {
    return this.useS3;
  }

  async uploadFile(
    file: Express.Multer.File,
    imageType: string,
    collectionId: string,
  ): Promise<{
    url: string;
    storageKey: string;
    filename: string;
    originalName: string;
    mimeType: string;
    size: number;
  }> {
    const ext = path.extname(file.originalname);
    const filename = `${uuidv4()}${ext}`;
    const storageKey = `collections/${collectionId}/${imageType}/${filename}`;

    if (this.useS3 && this.s3) {
      await this.s3
        .putObject({
          Bucket: this.bucket,
          Key: storageKey,
          Body: file.buffer,
          ContentType: file.mimetype,
        })
        .promise();

      const url = this.getSignedUrl(storageKey);

      return {
        url,
        storageKey,
        filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
      };
    }

    const localPath = path.join(this.uploadDir, filename);
    fs.writeFileSync(localPath, file.buffer);

    return {
      url: `/uploads/${filename}`,
      storageKey: filename,
      filename,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
    };
  }

  getSignedUrl(key: string): string {
    if (this.useS3 && this.s3) {
      return this.s3.getSignedUrl('getObject', {
        Bucket: this.bucket,
        Key: key,
        Expires: 3600,
      });
    }
    return `/uploads/${path.basename(key)}`;
  }

  resignImage(image: CollectionImage): CollectionImage {
    if (this.useS3 && image.storageKey) {
      return { ...image, url: this.getSignedUrl(image.storageKey) };
    }
    return image;
  }

  resignImages(images: CollectionImage[]): CollectionImage[] {
    if (!this.useS3) return images;
    return images.map((img) => this.resignImage(img));
  }

  async deleteFile(key: string): Promise<void> {
    if (this.useS3 && this.s3) {
      await this.s3
        .deleteObject({
          Bucket: this.bucket,
          Key: key,
        })
        .promise();
      return;
    }

    const localPath = path.join(this.uploadDir, path.basename(key));
    if (fs.existsSync(localPath)) {
      fs.unlinkSync(localPath);
    }
  }
}
