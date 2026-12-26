/**
 * Bojxona — Hujjat tahlili AI backend (NestJS).
 *
 * Frontend:
 *   1. POST /api/upload (multipart: files[], optional document_type) → { job_id, websocket_url }
 *   2. WebSocket /ws/process/{job_id} ga ulanadi
 *   3. Eventlarni oladi: STATUS_UPDATE → PROGRESS → ... → COMPLETED (data ichida) | FAILED
 */
import 'reflect-metadata';
import { Logger, LogLevel, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { existsSync, mkdirSync } from 'fs';
import * as path from 'path';
import { STATIC_DIR } from './app.controller';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { AppConfigService } from './config/app-config.service';

async function bootstrap() {
  const debug = !['0', 'false', 'no', 'off'].includes(String(process.env.APP_DEBUG ?? 'true').toLowerCase());
  const logLevels: LogLevel[] = debug
    ? ['error', 'warn', 'log', 'debug', 'verbose']
    : ['error', 'warn', 'log'];

  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: logLevels });
  const config = app.get(AppConfigService);
  const logger = new Logger('Bojxona');
  logger.log('Bojxona backend ishga tushmoqda...');

  // Upload papkasi
  const uploadDir = path.resolve(config.uploadDir);
  if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true });

  app.enableCors({
    origin: config.corsOriginsList,
    credentials: true,
    methods: '*',
    allowedHeaders: '*',
  });

  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: false }));
  app.useBodyParser('json', { limit: '20mb' });

  // Static files (demo UI)
  if (existsSync(STATIC_DIR)) app.useStaticAssets(STATIC_DIR, { prefix: '/static' });

  // Swagger — FastAPI /docs ekvivalenti
  const swaggerCfg = new DocumentBuilder()
    .setTitle('Bojxona — Hujjat tahlili AI')
    .setDescription("Bojxona hujjatlarini Gemini Vision orqali avtomatik tahlil qilish backend'i.")
    .setVersion('1.0.0')
    .build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, swaggerCfg));

  app.enableShutdownHooks();
  // AI mapping (Pro model + zaxira modellar) 5 daqiqadan oshishi mumkin — Node'ning standart
  // 300s requestTimeout'i so'rovni uzib qo'ymasligi uchun 15 daqiqaga oshiramiz.
  const server = app.getHttpServer();
  server.requestTimeout = 15 * 60 * 1000;
  server.headersTimeout = 15 * 60 * 1000 + 1000;

  await app.listen(config.appPort, config.appHost);
  logger.log(`🚀 Backend: http://localhost:${config.appPort}  (docs: /docs, ws: /ws/process/:jobId)`);
}

void bootstrap();
