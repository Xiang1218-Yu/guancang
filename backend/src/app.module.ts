import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_GUARD } from '@nestjs/core';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { entities } from './entities';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { RolesGuard } from './common/roles.guard';
import { StorageModule } from './storage/storage.module';
import { AuditModule } from './audit/audit.module';
import { CollectionsModule } from './collections/collections.module';
import { PlansModule } from './plans/plans.module';
import { ApprovalsModule } from './approvals/approvals.module';
import { MaterialsModule } from './materials/materials.module';
import { EnvironmentModule } from './environment/environment.module';
import { EvidenceModule } from './evidence/evidence.module';
import { DashboardModule } from './dashboard/dashboard.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('DB_HOST') || 'localhost',
        port: parseInt(config.get('DB_PORT') || '5432', 10),
        username: config.get('DB_USER') || 'postgres',
        password: config.get('DB_PASSWORD') || '',
        database: config.get('DB_NAME') || 'guancang',
        entities,
        synchronize: true,
      }),
    }),
    // 本地磁盘存储时通过 /files 静态暴露
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'storage'),
      serveRoot: '/files',
    }),
    StorageModule,
    AuditModule,
    AuthModule,
    CollectionsModule,
    PlansModule,
    ApprovalsModule,
    MaterialsModule,
    EnvironmentModule,
    EvidenceModule,
    DashboardModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
