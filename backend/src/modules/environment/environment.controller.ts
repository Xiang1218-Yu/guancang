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
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  IsString,
  IsOptional,
  IsNumber,
  IsObject,
  IsUUID,
  IsDateString,
  IsInt,
  Min,
  Max,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { EnvironmentService } from './environment.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../../entities';

class CreateEnvironmentObservationDto {
  @IsNumber()
  @IsOptional()
  temperature?: number;

  @IsNumber()
  @IsOptional()
  humidity?: number;

  @IsNumber()
  @IsOptional()
  luxLevel?: number;

  @IsNumber()
  @IsOptional()
  uvLevel?: number;

  @IsNumber()
  @IsOptional()
  airQuality?: number;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsObject()
  @IsOptional()
  readings?: Record<string, unknown>;

  @IsString()
  @IsOptional()
  observationLocation?: string;

  @IsUUID()
  collectionId: string;
}

class UpdateEnvironmentObservationDto {
  @IsNumber()
  @IsOptional()
  temperature?: number;

  @IsNumber()
  @IsOptional()
  humidity?: number;

  @IsNumber()
  @IsOptional()
  luxLevel?: number;

  @IsNumber()
  @IsOptional()
  uvLevel?: number;

  @IsNumber()
  @IsOptional()
  airQuality?: number;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsObject()
  @IsOptional()
  readings?: Record<string, unknown>;

  @IsString()
  @IsOptional()
  observationLocation?: string;

  @IsUUID()
  @IsOptional()
  collectionId?: string;
}

class QueryEnvironmentObservationDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit?: number = 10;

  @IsUUID()
  @IsOptional()
  collectionId?: string;

  @IsDateString()
  @IsOptional()
  startDate?: string;

  @IsDateString()
  @IsOptional()
  endDate?: string;

  @IsString()
  @IsOptional()
  observationLocation?: string;
}

class BatchCreateDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateEnvironmentObservationDto)
  observations: CreateEnvironmentObservationDto[];
}

@Controller('environment')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EnvironmentController {
  constructor(private readonly environmentService: EnvironmentService) {}

  @Get()
  findAll(@Query() query: QueryEnvironmentObservationDto) {
    return this.environmentService.findAll(query);
  }

  @Get('collection/:collectionId/summary')
  getSummary(@Param('collectionId', ParseUUIDPipe) collectionId: string) {
    return this.environmentService.getSummary(collectionId);
  }

  @Get('collection/:collectionId')
  findByCollection(@Param('collectionId', ParseUUIDPipe) collectionId: string) {
    return this.environmentService.findByCollection(collectionId);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.environmentService.findOne(id);
  }

  @Post('batch')
  @Roles(UserRole.RESTORER, UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  batchCreate(
    @Body() body: BatchCreateDto,
    @Req() req: any,
  ) {
    return this.environmentService.batchCreate(body.observations, req.user.id);
  }

  @Post()
  @Roles(UserRole.RESTORER, UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  create(
    @Body() dto: CreateEnvironmentObservationDto,
    @Req() req: any,
  ) {
    return this.environmentService.create(dto, req.user.id);
  }

  @Patch(':id')
  @Roles(UserRole.RESTORER, UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEnvironmentObservationDto,
  ) {
    return this.environmentService.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.RESTORER, UserRole.COLLECTION_MANAGER, UserRole.ADMIN)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.environmentService.remove(id);
  }
}
