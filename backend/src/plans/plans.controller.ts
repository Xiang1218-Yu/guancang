import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { PlansService } from './plans.service';
import { CreatePlanDto, UpdatePlanDto, SubmitPlanDto } from './dto';
import { Roles } from '../common/decorators';
import { UserRole } from '../common/enums';
import { CurrentUser, AuthUser } from '../common/current-user.decorator';

@Controller('plans')
export class PlansController {
  constructor(private readonly service: PlansService) {}

  @Get()
  findAll(@Query('collectionId') collectionId?: string) {
    return this.service.findAll(collectionId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(UserRole.RESTORER)
  create(@Body() dto: CreatePlanDto, @CurrentUser() user: AuthUser) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @Roles(UserRole.RESTORER)
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePlanDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.update(id, dto, user);
  }

  @Post(':id/submit')
  @Roles(UserRole.RESTORER)
  submit(
    @Param('id') id: string,
    @Body() dto: SubmitPlanDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.submit(id, dto, user);
  }
}
