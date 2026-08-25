import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { AuthGuard } from './common/guards/auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { StorageModule } from './modules/storage/storage.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { ArtifactsModule } from './modules/artifacts/artifacts.module';
import { ConditionReportsModule } from './modules/condition-reports/condition-reports.module';
import { PlansModule } from './modules/plans/plans.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { MaterialsModule } from './modules/materials/materials.module';
import { EnvironmentModule } from './modules/environment/environment.module';
import { EvidenceModule } from './modules/evidence/evidence.module';
import { SeedModule } from './modules/seed/seed.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService): TypeOrmModuleOptions => ({
        type: 'postgres',
        host: config.get<string>('DB_HOST', 'localhost'),
        port: parseInt(config.get<string>('DB_PORT', '5432'), 10),
        username: config.get<string>('DB_USER', 'postgres'),
        password: config.get<string>('DB_PASS', 'postgres'),
        database: config.get<string>('DB_NAME', 'guancang'),
        autoLoadEntities: true,
        synchronize: true, // 演示环境直接同步表结构
      }),
    }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET', 'dev-secret'),
        signOptions: { expiresIn: '12h' },
      }),
    }),
    StorageModule,
    AuditModule,
    AuthModule,
    UsersModule,
    ArtifactsModule,
    ConditionReportsModule,
    PlansModule,
    ApprovalsModule,
    MaterialsModule,
    EnvironmentModule,
    EvidenceModule,
    SeedModule,
  ],
  providers: [
    // 全局守卫：先认证，再鉴权
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
