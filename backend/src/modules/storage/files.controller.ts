import { BadRequestException, Controller, Get, NotFoundException, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import { Readable } from 'stream';
import { StorageService } from './storage.service';

/** 文件读取接口：/api/files/* 从 S3 流式返回 */
@Controller('files')
export class FilesController {
  constructor(private readonly storage: StorageService) {}

  @Get('*')
  async getFile(@Req() req: Request, @Res() res: Response): Promise<void> {
    // objectKey 可能包含多级路径，通过通配符参数取得完整 key
    const key = (req.params as Record<string, string>)[0];
    if (!key || key.startsWith('/') || key.includes('..')) {
      throw new BadRequestException('非法的文件路径');
    }
    try {
      const obj = await this.storage.getObject(key);
      res.setHeader('Content-Type', obj.ContentType || 'application/octet-stream');
      if (obj.ContentLength) res.setHeader('Content-Length', String(obj.ContentLength));
      (obj.Body as unknown as Readable).pipe(res);
    } catch (err: any) {
      if (err?.name === 'NoSuchKey' || err?.$metadata?.httpStatusCode === 404) {
        throw new NotFoundException('文件不存在');
      }
      throw err;
    }
  }
}
