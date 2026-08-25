import { Body, Controller, Get, Param, Post, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { EvidenceService } from './evidence.service';
import { CreateEvidenceExportDto } from './dto/evidence-export.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/auth-user';

@Controller('evidence')
export class EvidenceController {
  constructor(private readonly evidence: EvidenceService) {}

  /** 生成证据导出，登录即可 */
  @Post('exports')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateEvidenceExportDto) {
    return this.evidence.create(user, dto);
  }

  @Get('exports')
  list(@Query('artifactId') artifactId?: string) {
    return this.evidence.list(artifactId);
  }

  /** 302 重定向到预签名下载地址 */
  @Get('exports/:id/download')
  async download(@Param('id') id: string, @Res() res: Response) {
    const url = await this.evidence.getDownloadUrl(id);
    res.redirect(302, url);
  }
}
