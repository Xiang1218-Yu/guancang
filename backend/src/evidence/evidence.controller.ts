import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { EvidenceService } from './evidence.service';
import { Roles } from '../common/decorators';
import { UserRole } from '../common/enums';
import { CurrentUser, AuthUser } from '../common/current-user.decorator';

@Controller('evidence')
export class EvidenceController {
  constructor(private readonly service: EvidenceService) {}

  /** 实时组装证据链（复查时回溯） */
  @Get('chain/:collectionId')
  chain(@Param('collectionId') collectionId: string) {
    return this.service.buildChain(collectionId);
  }

  @Get('exports')
  listExports(@Query('collectionId') collectionId?: string) {
    return this.service.listExports(collectionId);
  }

  @Get('exports/:id')
  getExport(@Param('id') id: string) {
    return this.service.getExport(id);
  }

  @Post('exports/:collectionId')
  @Roles(UserRole.MANAGER, UserRole.COMMITTEE)
  export(
    @Param('collectionId') collectionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.export(collectionId, user);
  }
}
