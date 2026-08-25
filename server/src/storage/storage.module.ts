import { Module } from '@nestjs/common';
import { StorageService } from './storage.service';
import { StorageController } from './storage.controller';
import { STORAGE_DRIVER } from './storage.interface';
import { LocalStorageDriver } from './drivers/local-storage.driver';
import { S3StorageDriver } from './drivers/s3-storage.driver';

@Module({
  controllers: [StorageController],
  providers: [
    {
      provide: STORAGE_DRIVER,
      useFactory: () => {
        return process.env.STORAGE_DRIVER === 's3' ? new S3StorageDriver() : new LocalStorageDriver();
      },
    },
    StorageService,
  ],
  exports: [StorageService],
})
export class StorageModule {}
