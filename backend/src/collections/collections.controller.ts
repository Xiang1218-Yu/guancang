import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CollectionsService } from './collections.service';
import {
  CreateCollectionDto,
  UpdateCollectionDto,
  ImageMetaDto,
  CreateAssessmentDto,
} from './dto';
import { Roles } from '../common/decorators';
import { UserRole } from '../common/enums';
import { CurrentUser, AuthUser } from '../common/current-user.decorator';

@Controller('collections')
export class CollectionsController {
  constructor(private readonly service: CollectionsService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Post()
  @Roles(UserRole.MANAGER)
  create(@Body() dto: CreateCollectionDto, @CurrentUser() user: AuthUser) {
    return this.service.create(dto, user);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.MANAGER)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCollectionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.update(id, dto, user);
  }

  // 检查影像
  @Get(':id/images')
  listImages(@Param('id') id: string) {
    return this.service.listImages(id);
  }

  @Post(':id/images')
  @Roles(UserRole.RESTORER, UserRole.MANAGER)
  @UseInterceptors(FileInterceptor('file'))
  uploadImage(
    @Param('id') id: string,
    @UploadedFile() file: any,
    @Body() meta: ImageMetaDto,
    @CurrentUser() user: AuthUser,
  ) {
    if (!file) throw new BadRequestException('缺少上传文件 file');
    return this.service.addImage(id, file, meta, user);
  }

  // 状况评估
  @Get(':id/assessments')
  listAssessments(@Param('id') id: string) {
    return this.service.listAssessments(id);
  }

  @Post(':id/assessments')
  @Roles(UserRole.RESTORER, UserRole.MANAGER)
  createAssessment(
    @Param('id') id: string,
    @Body() dto: CreateAssessmentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.createAssessment(id, dto, user);
  }
}
