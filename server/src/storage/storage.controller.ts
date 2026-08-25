import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { StorageService } from './storage.service';
import { Public } from '../auth/public.decorator';

// 本地驱动下的文件流式读取入口（S3 驱动下影像地址为预签名 URL）。
// key 含 UUID 不可枚举，因此开放为公开访问，保证 <img> 与下载链接可直接打开。
@Controller('storage')
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  @Public()
  @Get(':key(*)')
  async download(@Param('key') key: string, @Res() res: Response) {
    const obj = await this.storage.get(key);
    if (!obj) {
      throw new NotFoundException('文件不存在');
    }
    const mimeByExt: Record<string, string> = {
      '.svg': 'image/svg+xml; charset=utf-8',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.json': 'application/json; charset=utf-8',
      '.md': 'text/markdown; charset=utf-8',
    };
    const ext = key.slice(key.lastIndexOf('.')).toLowerCase();
    const fallback = mimeByExt[ext] || 'application/octet-stream';
    res.setHeader('Content-Type', obj.contentType && obj.contentType !== 'application/octet-stream' ? obj.contentType : fallback);
    res.send(obj.body);
  }
}
