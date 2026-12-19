import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppConfigModule } from './config/app-config.module';
import { DocumentsModule } from './documents/documents.module';
import { ExtractionModule } from './extraction/extraction.module';
import { FormsModule } from './forms/forms.module';
import { GeminiModule } from './gemini/gemini.module';
import { PagesModule } from './pages/pages.module';
import { PrismaModule } from './prisma/prisma.module';
import { StorageModule } from './storage/storage.module';
import { TelegramModule } from './telegram/telegram.module';
import { UploadModule } from './upload/upload.module';
import { WebsocketModule } from './websocket/websocket.module';

@Module({
  imports: [
    // Infratuzilma (global)
    AppConfigModule,
    PrismaModule,
    StorageModule,
    PagesModule,
    GeminiModule,
    WebsocketModule,
    ExtractionModule,
    // API
    UploadModule,
    DocumentsModule,
    FormsModule,
    TelegramModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
