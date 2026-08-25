import { Global, Module } from '@nestjs/common';
import { StorageService } from './storage.service';
import { UploadsController } from './uploads.controller';
import { FilesController } from './files.controller';

/** 存储模块全局注册，方便各业务模块直接注入 StorageService */
@Global()
@Module({
  providers: [StorageService],
  controllers: [UploadsController, FilesController],
  exports: [StorageService],
})
export class StorageModule {}
