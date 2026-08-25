import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { MaterialsService } from './materials.service';
import { CreateMaterialDto, CreateOperationLogDto } from './dto';
import { Roles } from '../common/decorators';
import { UserRole } from '../common/enums';
import { CurrentUser, AuthUser } from '../common/current-user.decorator';

@Controller('materials')
export class MaterialsController {
  constructor(private readonly service: MaterialsService) {}

  @Get()
  list() {
    return this.service.listMaterials();
  }

  @Post()
  @Roles(UserRole.RESTORER, UserRole.MANAGER)
  create(@Body() dto: CreateMaterialDto, @CurrentUser() user: AuthUser) {
    return this.service.createMaterial(dto, user);
  }

  // 操作日志（放在 :id 之前避免路由冲突）
  @Get('operation-logs')
  listLogs(@Query('collectionId') collectionId?: string) {
    return this.service.listOperationLogs(collectionId);
  }

  @Post('operation-logs')
  @Roles(UserRole.RESTORER)
  createLog(@Body() dto: CreateOperationLogDto, @CurrentUser() user: AuthUser) {
    return this.service.createOperationLog(dto, user);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.service.getMaterial(id);
  }

  @Get(':id/trace')
  trace(@Param('id') id: string) {
    return this.service.traceMaterial(id);
  }
}
