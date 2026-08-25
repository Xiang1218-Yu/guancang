import {
  Controller,
  Post,
  Delete,
  Get,
  Body,
  Param,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { StorageService } from './storage.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../../entities';

@Controller('storage')
@UseGuards(JwtAuthGuard, RolesGuard)
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Post('upload')
  @Roles(UserRole.RESTORER, UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  @UseInterceptors(FileInterceptor('file'))
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { imageType: string; collectionId: string },
    @Req() req: any,
  ) {
    return this.storageService.uploadFile(
      file,
      body.imageType,
      body.collectionId,
    );
  }

  @Post('upload/multiple')
  @Roles(UserRole.RESTORER, UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  @UseInterceptors(FilesInterceptor('files', 10))
  async uploadMultiple(
    @UploadedFiles() files: Express.Multer.File[],
    @Body() body: { imageType: string; collectionId: string },
    @Req() req: any,
  ) {
    return Promise.all(
      files.map((file) =>
        this.storageService.uploadFile(
          file,
          body.imageType,
          body.collectionId,
        ),
      ),
    );
  }

  @Get('resign/:key')
  resignUrl(@Param('key') key: string) {
    const url = this.storageService.getSignedUrl(decodeURIComponent(key));
    return { url };
  }

  @Delete('*')
  @Roles(UserRole.RESTORER, UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  async remove(@Req() req: any) {
    const key = (req.params?.[0] ?? req.path).replace(/^\/?storage\//, '');
    await this.storageService.deleteFile(key);
    return { success: true };
  }
}
