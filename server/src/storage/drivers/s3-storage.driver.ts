import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { StorageDriver, StorageObject, PutObjectOptions } from '../storage.interface';

// S3 兼容对象存储驱动：适用于 MinIO / AWS S3 / 阿里云 OSS 等
@Injectable()
export class S3StorageDriver implements StorageDriver, OnModuleInit {
  private readonly logger = new Logger(S3StorageDriver.name);
  readonly name = 's3';
  private client: S3Client;
  private bucket: string;
  private region: string;

  constructor() {
    const endpoint = process.env.S3_ENDPOINT || 'http://localhost:9000';
    this.region = process.env.S3_REGION || 'us-east-1';
    this.bucket = process.env.S3_BUCKET || 'guancang-evidence';
    const forcePathStyle = (process.env.S3_FORCE_PATH_STYLE || 'true') !== 'false';
    this.client = new S3Client({
      endpoint,
      region: this.region,
      forcePathStyle,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY || 'guancang',
        secretAccessKey: process.env.S3_SECRET_KEY || 'guancang123',
      },
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      this.logger.log(`S3 存储驱动已就绪，bucket=${this.bucket}`);
    } catch (err) {
      try {
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.logger.log(`bucket 不存在，已自动创建: ${this.bucket}`);
      } catch (createErr) {
        this.logger.error(`S3 bucket 初始化失败: ${(createErr as Error).message}`);
      }
    }
  }

  async put(key: string, body: Buffer, options?: PutObjectOptions): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: options?.contentType || 'application/octet-stream',
      }),
    );
  }

  async get(key: string): Promise<StorageObject | null> {
    try {
      const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      const bytes = await res.Body?.transformToByteArray();
      if (!bytes) {
        return null;
      }
      return { body: Buffer.from(bytes), contentType: res.ContentType };
    } catch {
      return null;
    }
  }

  async getUrl(key: string): Promise<string> {
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: key });
    return getSignedUrl(this.client, command, { expiresIn: 3600 });
  }

  // 长期稳定 URL：path-style 公开对象路径（部署时对 bucket 授予只读，见 docker-compose 初始化任务）
  async getStableUrl(key: string): Promise<string> {
    const endpoint = (process.env.S3_ENDPOINT || 'http://localhost:9000').replace(/\/+$/, '');
    const publicBase = process.env.S3_PUBLIC_URL ? process.env.S3_PUBLIC_URL.replace(/\/+$/, '') : `${endpoint}/${this.bucket}`;
    return `${publicBase}/${key.split('/').map(encodeURIComponent).join('/')}`;
  }
}
