import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { EnvironmentService } from './environment.service';
import { CreateObservationDto } from './dto';
import { Roles } from '../common/decorators';
import { UserRole } from '../common/enums';
import { CurrentUser, AuthUser } from '../common/current-user.decorator';

@Controller('environment')
export class EnvironmentController {
  constructor(private readonly service: EnvironmentService) {}

  @Get('observations')
  list(@Query('collectionId') collectionId?: string) {
    return this.service.list(collectionId);
  }

  @Get('safe-ranges')
  ranges() {
    return this.service.safeRanges;
  }

  @Post('observations')
  @Roles(UserRole.RESTORER, UserRole.MANAGER)
  create(@Body() dto: CreateObservationDto, @CurrentUser() user: AuthUser) {
    return this.service.create(dto, user);
  }
}
