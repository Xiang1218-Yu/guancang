import { Inject, Injectable } from '@nestjs/common';
import { v4 as uuid } from 'uuid';
import { STORAGE_DRIVER, StorageDriver } from './storage.interface';

@Injectable()
export class StorageService {
  constructor(@Inject(STORAGE_DRIVER) private readonly driver: StorageDriver) {}

  get driverName(): string {
    return this.driver.name;
  }

  // 生成对象 key 并上传，返回 key
  async upload(prefix: string, filename: string, body: Buffer, contentType?: string): Promise<string> {
    const safeName = filename.replace(/[^\w.\-一-龥]/g, '_');
    const key = `${prefix.replace(/\/+$/, '')}/${uuid()}-${safeName}`;
    await this.driver.put(key, body, { contentType });
    return key;
  }

  async put(key: string, body: Buffer, contentType?: string): Promise<void> {
    await this.driver.put(key, body, { contentType });
  }

  async get(key: string) {
    return this.driver.get(key);
  }

  async getUrl(key: string): Promise<string> {
    return this.driver.getUrl(key);
  }

  // 长期稳定 URL（不过期），用于证据包等归档引用
  async getStableUrl(key: string): Promise<string> {
    return this.driver.getStableUrl(key);
  }

  // 对象复制：用于把影像固化进证据包目录，保证导出内容长期可访问
  async copyObject(srcKey: string, destKey: string): Promise<void> {
    const obj = await this.driver.get(srcKey);
    if (!obj) {
      throw new Error(`源对象不存在，无法复制到证据包：${srcKey}`);
    }
    await this.driver.put(destKey, obj.body, { contentType: obj.contentType });
  }
}
