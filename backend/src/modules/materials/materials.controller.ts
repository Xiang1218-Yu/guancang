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
import {
  IsString,
  IsOptional,
  IsInt,
  IsNumber,
  IsDateString,
  IsNotEmpty,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { MaterialsService } from './materials.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../../entities';

class CreateMaterialDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  manufacturer?: string;

  @IsOptional()
  @IsString()
  supplier?: string;

  @IsOptional()
  @IsString()
  batchNumber?: string;

  @IsOptional()
  @IsString()
  lotNumber?: string;

  @IsOptional()
  @IsDateString()
  productionDate?: string;

  @IsOptional()
  @IsDateString()
  expiryDate?: string;

  @IsOptional()
  @IsString()
  safetyDataSheetUrl?: string;

  @IsOptional()
  @IsString()
  composition?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  currentStock?: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsString()
  storageLocation?: string;
}

class UpdateMaterialDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  manufacturer?: string;

  @IsOptional()
  @IsString()
  supplier?: string;

  @IsOptional()
  @IsString()
  batchNumber?: string;

  @IsOptional()
  @IsString()
  lotNumber?: string;

  @IsOptional()
  @IsDateString()
  productionDate?: string;

  @IsOptional()
  @IsDateString()
  expiryDate?: string;

  @IsOptional()
  @IsString()
  safetyDataSheetUrl?: string;

  @IsOptional()
  @IsString()
  composition?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  currentStock?: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsString()
  storageLocation?: string;
}

class CreateUsageDto {
  @IsString()
  @IsNotEmpty()
  planId: string;

  @IsOptional()
  @IsString()
  stepId?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  quantity: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsString()
  purpose?: string;
}

class ListMaterialsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  @IsOptional()
  @IsString()
  keyword?: string;

  @IsOptional()
  @IsString()
  category?: string;
}

@Controller('materials')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MaterialsController {
  constructor(private readonly materialsService: MaterialsService) {}

  @Get()
  list(@Query() query: ListMaterialsQueryDto) {
    return this.materialsService.list(query);
  }

  @Get('trace/:batchNumber')
  trace(@Param('batchNumber') batchNumber: string) {
    return this.materialsService.traceByBatch(batchNumber);
  }

  @Get('usages/plan/:planId')
  usagesByPlan(@Param('planId') planId: string) {
    return this.materialsService.usagesByPlan(planId);
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.materialsService.detail(id);
  }

  @Post()
  @Roles(UserRole.RESTORER, UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  create(@Body() dto: CreateMaterialDto, @Req() req: any) {
    return this.materialsService.create(dto, req.user.id);
  }

  @Patch(':id')
  @Roles(UserRole.RESTORER, UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateMaterialDto) {
    return this.materialsService.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.materialsService.remove(id);
  }

  @Post(':id/usages')
  @Roles(UserRole.RESTORER, UserRole.ADMIN)
  addUsage(
    @Param('id') id: string,
    @Body() dto: CreateUsageDto,
    @Req() req: any,
  ) {
    return this.materialsService.createUsage(id, dto, req.user.id);
  }

  @Get(':id/usages')
  listUsages(@Param('id') id: string) {
    return this.materialsService.listUsages(id);
  }
}
