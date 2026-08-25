import { Controller, Get, Query } from '@nestjs/common';
import { AuditService } from './audit.service';

/** 审计查询接口 */
@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  list(
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('limit') limit?: string,
  ) {
    const parsed = parseInt(limit ?? '', 10);
    return this.audit.list({
      entityType,
      entityId,
      limit: Number.isFinite(parsed) && parsed > 0 ? parsed : 100,
    });
  }
}
