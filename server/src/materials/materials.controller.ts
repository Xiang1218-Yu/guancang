import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { MaterialsService } from './materials.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../database/enums';
import { User } from '../database/entities/user.entity';
import { CreateMaterialBatchDto, CreateOperationLogDto } from './dto/materials.dto';

@Controller()
export class MaterialsController {
  constructor(private readonly materialsService: MaterialsService) {}

  // ---------- 材料批次（材料追溯） ----------
  @Get('materials')
  listBatches(@Query('collectionId') collectionId?: string, @Query('query') query?: string) {
    return this.materialsService.findBatches({ collectionId, query });
  }

  @Get('materials/:id')
  batchDetail(@Param('id') id: string) {
    return this.materialsService.findBatch(id);
  }

  @Post('materials')
  @Roles(UserRole.RESTORER, UserRole.MANAGER)
  createBatch(@Body() dto: CreateMaterialBatchDto, @CurrentUser() user: User) {
    return this.materialsService.createBatch(dto, user);
  }

  // ---------- 操作日志 ----------
  @Get('operations')
  listOperations(@Query('collectionId') collectionId?: string, @Query('planId') planId?: string) {
    return this.materialsService.findOperations({ collectionId, planId });
  }

  @Post('operations')
  @Roles(UserRole.RESTORER)
  createOperation(@Body() dto: CreateOperationLogDto, @CurrentUser() user: User) {
    return this.materialsService.createOperation(dto, user);
  }
}
