import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // 全局 /api 前缀
  app.setGlobalPrefix('api');
  // DTO 校验：剔除未声明字段，自动类型转换
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableCors();

  const port = parseInt(process.env.PORT ?? '3000', 10);
  await app.listen(port);
  new Logger('Bootstrap').log(`馆藏修复证据编排与审批系统已启动：http://localhost:${port}/api`);
}

bootstrap();
