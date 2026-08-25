import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CollectionsService } from './collections.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../database/enums';
import { User } from '../database/entities/user.entity';
import { CreateCollectionDto, CreateConditionReportDto, UpdateCollectionDto } from './dto/collection.dto';

@Controller('collections')
export class CollectionsController {
  constructor(private readonly collectionsService: CollectionsService) {}

  @Get()
  list() {
    return this.collectionsService.findAll();
  }

  @Post()
  @Roles(UserRole.RESTORER, UserRole.MANAGER)
  create(@Body() dto: CreateCollectionDto, @CurrentUser() user: User) {
    return this.collectionsService.create(dto, user);
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.collectionsService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.RESTORER, UserRole.MANAGER)
  update(@Param('id') id: string, @Body() dto: UpdateCollectionDto, @CurrentUser() user: User) {
    return this.collectionsService.update(id, dto, user);
  }

  @Get(':id/images')
  listImages(@Param('id') id: string) {
    return this.collectionsService.listImages(id);
  }

  @Post(':id/images')
  @Roles(UserRole.RESTORER, UserRole.MANAGER)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 20 * 1024 * 1024 } }))
  uploadImage(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { caption?: string; kind?: string },
    @CurrentUser() user: User,
  ) {
    return this.collectionsService.uploadImage(id, file, body, user);
  }

  @Get(':id/reports')
  listReports(@Param('id') id: string) {
    return this.collectionsService.listReports(id);
  }

  @Post(':id/reports')
  @Roles(UserRole.RESTORER, UserRole.MANAGER)
  createReport(
    @Param('id') id: string,
    @Body() dto: CreateConditionReportDto,
    @CurrentUser() user: User,
  ) {
    return this.collectionsService.createReport(id, dto, user);
  }
}
