import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CollectionsService } from './collections.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../../entities';
import { CreateCollectionDto } from './dto/create-collection.dto';
import { UpdateCollectionDto } from './dto/update-collection.dto';
import { QueryCollectionDto } from './dto/query-collection.dto';
import { CreateImageDto } from './dto/create-image.dto';
import { CreateAssessmentDto } from './dto/create-assessment.dto';

@Controller('collections')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CollectionsController {
  constructor(private readonly collectionsService: CollectionsService) {}

  @Get()
  findAll(@Query() query: QueryCollectionDto) {
    return this.collectionsService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.collectionsService.findOne(id);
  }

  @Post()
  @Roles(UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  create(@Body() dto: CreateCollectionDto) {
    return this.collectionsService.create(dto);
  }

  @Patch(':id')
  @Roles(UserRole.COLLECTION_MANAGER, UserRole.ADMIN, UserRole.RESTORER)
  update(@Param('id') id: string, @Body() dto: UpdateCollectionDto) {
    return this.collectionsService.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.collectionsService.remove(id);
  }

  @Post(':id/images')
  @Roles(UserRole.RESTORER, UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  addImage(@Param('id') id: string, @Body() dto: CreateImageDto) {
    return this.collectionsService.addImage(id, dto);
  }

  @Get(':id/images')
  findImages(@Param('id') id: string) {
    return this.collectionsService.findImages(id);
  }

  @Delete('images/:imageId')
  @Roles(UserRole.RESTORER, UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  removeImage(@Param('imageId') imageId: string) {
    return this.collectionsService.removeImage(imageId);
  }

  @Post(':id/assessments')
  @Roles(UserRole.RESTORER, UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  createAssessment(
    @Param('id') id: string,
    @Body() dto: CreateAssessmentDto,
    @Req() req: any,
  ) {
    return this.collectionsService.createAssessment(id, dto, req.user.id);
  }

  @Get(':id/assessments')
  findAssessments(@Param('id') id: string) {
    return this.collectionsService.findAssessments(id);
  }

  @Get(':id/timeline')
  getTimeline(@Param('id') id: string) {
    return this.collectionsService.getTimeline(id);
  }
}
