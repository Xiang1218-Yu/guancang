import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../database/enums';
import { User } from '../database/entities/user.entity';
import { CreateReviewDto } from './dto/review.dto';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get()
  list(@Query('collectionId') collectionId?: string) {
    return this.reviewsService.findAll(collectionId);
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.reviewsService.findOne(id);
  }

  @Post()
  @Roles(UserRole.MANAGER, UserRole.COMMITTEE)
  create(@Body() dto: CreateReviewDto, @CurrentUser() user: User) {
    return this.reviewsService.create(dto, user);
  }
}
