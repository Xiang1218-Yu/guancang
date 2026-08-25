import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

export interface StoredObject {
  objectKey: string;
  url: string;
  size: number;
}

/**
 * S3 兼容对象存储服务。
 * 优先使用 S3/MinIO；当端点不可达或显式配置 STORAGE_DRIVER=local 时，
 * 自动回退到本地磁盘（storage/ 目录 + /files 静态路由），保证系统在
 * 无 Docker/MinIO 的环境下依然可运行、可验证。
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private client: S3Client | null = null;
  private bucket: string;
  private publicEndpoint: string;
  private driver: 's3' | 'local' = 's3';
  private localDir: string;
  private ready = false;

  constructor(private readonly config: ConfigService) {
    this.bucket = this.config.get('S3_BUCKET') || 'guancang-evidence';
    this.publicEndpoint =
      this.config.get('S3_PUBLIC_ENDPOINT') || this.config.get('S3_ENDPOINT') || '';
    this.localDir = path.resolve(process.cwd(), 'storage');
    const forced = (this.config.get('STORAGE_DRIVER') || '').toLowerCase();
    if (forced === 'local') {
      this.driver = 'local';
    } else {
      this.client = new S3Client({
        endpoint: this.config.get('S3_ENDPOINT'),
        region: this.config.get('S3_REGION') || 'us-east-1',
        forcePathStyle: (this.config.get('S3_FORCE_PATH_STYLE') || 'true') === 'true',
        credentials: {
          accessKeyId: this.config.get('S3_ACCESS_KEY') || 'minioadmin',
          secretAccessKey: this.config.get('S3_SECRET_KEY') || 'minioadmin',
        },
      });
    }
  }

  async init() {
    if (this.driver === 'local') {
      this.ensureLocalDir();
      this.ready = true;
      this.logger.log(`存储驱动: 本地磁盘 (${this.localDir})`);
      return;
    }
    try {
      await this.ensureBucket();
      this.ready = true;
      this.logger.log(`存储驱动: S3 兼容 (${this.config.get('S3_ENDPOINT')}/${this.bucket})`);
    } catch (e) {
      this.driver = 'local';
      this.ensureLocalDir();
      this.ready = true;
      this.logger.warn(
        `S3 端点不可达，已回退到本地磁盘存储 (${this.localDir})。原因: ${(e as Error).message}`,
      );
    }
  }

  private ensureLocalDir() {
    if (!fs.existsSync(this.localDir)) {
      fs.mkdirSync(this.localDir, { recursive: true });
    }
  }

  private async ensureBucket() {
    try {
      await this.client!.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      await this.client!.send(new CreateBucketCommand({ Bucket: this.bucket }));
    }
  }

  buildKey(prefix: string, fileName: string): string {
    const safe = fileName.replace(/[^\w.\-]+/g, '_');
    return `${prefix}/${Date.now()}-${randomUUID().slice(0, 8)}-${safe}`;
  }

  async put(
    objectKey: string,
    body: Buffer,
    contentType?: string,
  ): Promise<StoredObject> {
    if (this.driver === 'local') {
      const full = path.join(this.localDir, objectKey);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, body);
      return {
        objectKey,
        url: `/files/${objectKey}`,
        size: body.length,
      };
    }
    await this.client!.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
        Body: body,
        ContentType: contentType,
      }),
    );
    return {
      objectKey,
      url: await this.getUrl(objectKey),
      size: body.length,
    };
  }

  async getUrl(objectKey: string): Promise<string> {
    if (!objectKey) return '';
    if (this.driver === 'local') {
      return `/files/${objectKey}`;
    }
    const cmd = new GetObjectCommand({ Bucket: this.bucket, Key: objectKey });
    return getSignedUrl(this.client!, cmd, { expiresIn: 3600 });
  }

  async getBuffer(objectKey: string): Promise<Buffer | null> {
    if (this.driver === 'local') {
      const full = path.join(this.localDir, objectKey);
      if (!fs.existsSync(full)) return null;
      return fs.readFileSync(full);
    }
    try {
      const res = await this.client!.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: objectKey }),
      );
      const bytes = await res.Body!.transformToByteArray();
      return Buffer.from(bytes);
    } catch {
      return null;
    }
  }

  get localStorageDir() {
    return this.localDir;
  }

  get currentDriver() {
    return this.driver;
  }
}
