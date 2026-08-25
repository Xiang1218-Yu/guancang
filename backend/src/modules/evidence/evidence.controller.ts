import {
  Controller,
  Get,
  Param,
  Res,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Response } from 'express';
import { EvidenceService } from './evidence.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('evidence')
@UseGuards(JwtAuthGuard)
export class EvidenceController {
  constructor(private readonly evidenceService: EvidenceService) {}

  @Get('collection/:id/export')
  async exportCollectionEvidence(
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const evidence = await this.evidenceService.getCollectionEvidence(id);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const accessionNumber = evidence.collection.accessionNumber;
    const filename = `evidence-${accessionNumber}-${timestamp}.json`;

    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=${filename}`,
    );
    res.send(JSON.stringify(evidence, null, 2));
  }

  @Get('plan/:id/export')
  async exportPlanEvidence(
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const evidence = await this.evidenceService.getPlanEvidence(id);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `evidence-plan-${id}-${timestamp}.json`;

    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=${filename}`,
    );
    res.send(JSON.stringify(evidence, null, 2));
  }

  @Get('collection/:id')
  getCollectionEvidence(@Param('id', ParseUUIDPipe) id: string) {
    return this.evidenceService.getCollectionEvidence(id);
  }

  @Get('plan/:id')
  getPlanEvidence(@Param('id', ParseUUIDPipe) id: string) {
    return this.evidenceService.getPlanEvidence(id);
  }

  @Get('audit-trail/:planId')
  getAuditTrail(@Param('planId', ParseUUIDPipe) planId: string) {
    return this.evidenceService.getAuditTrail(planId);
  }
}
