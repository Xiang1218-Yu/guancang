import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ArtifactsService, artifactImageUploadOptions } from './artifacts.service';
import { CreateArtifactDto, UpdateArtifactDto, UploadImageDto } from './dto/artifact.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/auth-user';
import { UserRole } from '../../entities/enums';

@Controller('artifacts')
export class ArtifactsController {
  constructor(private readonly artifacts: ArtifactsService) {}

  @Get()
  list(
    @Query('keyword') keyword?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.artifacts.list({ keyword, status, page, pageSize });
  }

  /** 新建藏品（仅藏品管理员） */
  @Post()
  @Roles(UserRole.REGISTRAR)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateArtifactDto) {
    return this.artifacts.create(user, dto);
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.artifacts.detail(id);
  }

  /** 更新藏品信息（仅藏品管理员） */
  @Patch(':id')
  @Roles(UserRole.REGISTRAR)
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateArtifactDto) {
    return this.artifacts.update(user, id, dto);
  }

  @Get(':id/images')
  listImages(@Param('id') id: string) {
    return this.artifacts.listImages(id);
  }

  /** 上传检查影像，登录即可 */
  @Post(':id/images')
  @UseInterceptors(FileInterceptor('file', artifactImageUploadOptions))
  uploadImage(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @UploadedFile() file?: Express.Multer.File,
    @Body() dto?: UploadImageDto,
  ) {
    return this.artifacts.addImage(id, user, file, dto?.kind, dto?.note);
  }
}
