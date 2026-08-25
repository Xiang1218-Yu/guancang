import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { StorageDriver, StorageObject, PutObjectOptions } from '../storage.interface';

// 本地磁盘兜底驱动：未配置 S3 时使用，文件通过 /api/storage/* 流式读取
@Injectable()
export class LocalStorageDriver implements StorageDriver {
  private readonly logger = new Logger(LocalStorageDriver.name);
  readonly name = 'local';
  private readonly root: string;

  constructor() {
    this.root = path.resolve(process.env.STORAGE_LOCAL_DIR || path.join(process.cwd(), 'storage-data'));
    if (!fs.existsSync(this.root)) {
      fs.mkdirSync(this.root, { recursive: true });
    }
    this.logger.log(`本地存储驱动已启用，根目录: ${this.root}`);
  }

  private resolve(key: string): string {
    const target = path.resolve(this.root, key);
    if (!target.startsWith(this.root + path.sep) && target !== this.root) {
      throw new Error('非法的存储 key');
    }
    return target;
  }

  async put(key: string, body: Buffer, _options?: PutObjectOptions): Promise<void> {
    const filePath = this.resolve(key);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, body);
  }

  async get(key: string): Promise<StorageObject | null> {
    const filePath = this.resolve(key);
    if (!fs.existsSync(filePath)) {
      return null;
    }
    return { body: fs.readFileSync(filePath) };
  }

  async getUrl(key: string): Promise<string> {
    return encodeURI(`/api/storage/${key}`);
  }

  async getStableUrl(key: string): Promise<string> {
    return encodeURI(`/api/storage/${key}`);
  }
}
