import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { EnvironmentService } from './environment.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { User } from '../database/entities/user.entity';
import { CreateObservationDto } from './dto/environment.dto';

@Controller('environment')
export class EnvironmentController {
  constructor(private readonly environmentService: EnvironmentService) {}

  @Get()
  list(@Query('collectionId') collectionId?: string) {
    return this.environmentService.findAll(collectionId);
  }

  @Post()
  create(@Body() dto: CreateObservationDto, @CurrentUser() user: User) {
    return this.environmentService.create(dto, user);
  }
}
