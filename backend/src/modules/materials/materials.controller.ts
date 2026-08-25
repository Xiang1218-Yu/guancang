import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { MaterialsService } from './materials.service';
import { CreateMaterialBatchDto } from './dto/material-batch.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/auth-user';
import { UserRole } from '../../entities/enums';

@Controller('materials')
export class MaterialsController {
  constructor(private readonly materials: MaterialsService) {}

  @Get('batches')
  list(@Query('keyword') keyword?: string, @Query('type') type?: string) {
    return this.materials.list({ keyword, type });
  }

  /** 登记材料批次（仅藏品管理员） */
  @Post('batches')
  @Roles(UserRole.REGISTRAR)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateMaterialBatchDto) {
    return this.materials.create(user, dto);
  }

  @Get('batches/:id')
  detail(@Param('id') id: string) {
    return this.materials.detail(id);
  }
}
