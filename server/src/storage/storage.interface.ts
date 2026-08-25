export interface PutObjectOptions {
  contentType?: string;
}

export interface StorageObject {
  body: Buffer;
  contentType?: string;
}

// 对象存储驱动抽象：S3 兼容实现与本地磁盘实现共用同一接口
export interface StorageDriver {
  readonly name: string;
  put(key: string, body: Buffer, options?: PutObjectOptions): Promise<void>;
  get(key: string): Promise<StorageObject | null>;
  // 短期访问 URL：S3 驱动返回预签名 URL，本地驱动返回后端流式地址
  getUrl(key: string): Promise<string>;
  // 长期稳定 URL：不随时间过期（S3 为公开对象路径，本地为后端流式地址）
  getStableUrl(key: string): Promise<string>;
}

export const STORAGE_DRIVER = 'STORAGE_DRIVER';
