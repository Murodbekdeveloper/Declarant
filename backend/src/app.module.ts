import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AttachmentsModule } from './attachments/attachments.module';
import { AppConfigModule } from './config/app-config.module';
import { DeclarationsModule } from './declarations/declarations.module';
import { DocumentsModule } from './documents/documents.module';
import { ExtractionModule } from './extraction/extraction.module';
import { FormsModule } from './forms/forms.module';
import { FxModule } from './fx/fx.module';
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
    DeclarationsModule,
    // API
    UploadModule,
    DocumentsModule,
    FormsModule,
    TelegramModule,
    AttachmentsModule,
    FxModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
