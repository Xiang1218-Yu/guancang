import { Module, OnModuleInit } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { AuthModule } from './modules/auth/auth.module';
import { CollectionsModule } from './modules/collections/collections.module';
import { RestorationPlansModule } from './modules/restoration-plans/restoration-plans.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { MaterialsModule } from './modules/materials/materials.module';
import { EnvironmentModule } from './modules/environment/environment.module';
import { EvidenceModule } from './modules/evidence/evidence.module';
import { StorageModule } from './modules/storage/storage.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { entities, User, Collection, Material } from './entities';
import { SeedService } from './seed.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('DB_HOST', 'localhost'),
        port: parseInt(config.get('DB_PORT', '5432'), 10),
        username: config.get('DB_USER', 'postgres'),
        password: config.get('DB_PASS', 'postgres'),
        database: config.get('DB_NAME', 'guancang'),
        entities,
        synchronize: config.get('NODE_ENV') !== 'production',
        logging: false,
      }),
    }),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'uploads'),
      serveRoot: '/uploads',
    }),
    AuthModule,
    CollectionsModule,
    RestorationPlansModule,
    ApprovalsModule,
    MaterialsModule,
    EnvironmentModule,
    EvidenceModule,
    StorageModule,
    DashboardModule,
    TypeOrmModule.forFeature([User, Collection, Material]),
  ],
  providers: [SeedService],
})
export class AppModule implements OnModuleInit {
  constructor(private readonly seedService: SeedService) {}

  async onModuleInit() {
    await this.seedService.seed();
  }
}
