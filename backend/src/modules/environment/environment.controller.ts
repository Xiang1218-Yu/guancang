import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { EnvironmentService } from './environment.service';
import { CreateEnvironmentReadingDto } from './dto/environment-reading.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/auth-user';

@Controller('environment')
export class EnvironmentController {
  constructor(private readonly environment: EnvironmentService) {}

  @Get('readings')
  list(
    @Query('artifactId') artifactId?: string,
    @Query('location') location?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
  ) {
    return this.environment.list({ artifactId, location, from, to, limit });
  }

  /** 记录环境观测，登录即可 */
  @Post('readings')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateEnvironmentReadingDto) {
    return this.environment.create(user, dto);
  }

  @Get('locations')
  locations() {
    return this.environment.locations();
  }
}
