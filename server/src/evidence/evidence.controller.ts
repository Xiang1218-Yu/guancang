import { Body, Controller, Get, Param, Post, Query, Res, BadRequestException } from '@nestjs/common';
import type { Response } from 'express';
import { EvidenceService } from './evidence.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { User } from '../database/entities/user.entity';

@Controller('evidence')
export class EvidenceController {
  constructor(private readonly evidenceService: EvidenceService) {}

  @Get()
  list(@Query('collectionId') collectionId?: string) {
    return this.evidenceService.list(collectionId);
  }

  @Post()
  create(
    @Body() body: { collectionId: string; planId?: string },
    @CurrentUser() user: User,
  ) {
    if (!body.collectionId) throw new BadRequestException('缺少藏品 id');
    return this.evidenceService.createExport(body.collectionId, body.planId || null, user);
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.evidenceService.findOne(id);
  }

  @Get(':id/download')
  async download(
    @Param('id') id: string,
    @Query('format') format: 'json' | 'md',
    @Res() res: Response,
  ) {
    const file = await this.evidenceService.getDownload(id, format === 'md' ? 'md' : 'json');
    res.setHeader('Content-Type', file.contentType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`);
    res.send(file.body);
  }
}
