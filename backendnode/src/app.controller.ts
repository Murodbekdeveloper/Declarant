import { Controller, Get, Res } from '@nestjs/common';
import { ApiExcludeEndpoint, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { existsSync } from 'fs';
import * as path from 'path';
import { GeminiClientService } from './gemini/gemini-client.service';
import { getSupportedLanguages } from './gemini/prompts';

export const STATIC_DIR = path.resolve(__dirname, '..', 'static');

@ApiTags('meta')
@Controller()
export class AppController {
  constructor(private readonly gemini: GeminiClientService) {}

  /** Demo UI sahifasi. */
  @Get()
  @ApiExcludeEndpoint()
  root(@Res() res: Response) {
    const index = path.join(STATIC_DIR, 'index.html');
    if (existsSync(index)) return res.sendFile(index);
    return res.json({
      name: 'Bojxona Backend',
      version: '1.0.0',
      docs: '/docs',
      endpoints: {
        upload: 'POST /api/upload',
        list: 'GET /api/documents',
        by_id: 'GET /api/documents/{document_id}',
        by_job: 'GET /api/documents/by-job/{job_id}',
        delete: 'DELETE /api/documents/{document_id}',
        websocket: 'WS /ws/process/{job_id}',
      },
    });
  }

  @Get('api/info')
  @ApiOperation({ summary: 'API info' })
  info() {
    return { name: 'Bojxona Backend', version: '1.0.0', docs: '/docs', demo_ui: '/' };
  }

  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Get('api/gemini-status')
  @ApiOperation({ summary: 'API keylar holati (debug/monitoring)' })
  geminiStatus() {
    try {
      return this.gemini.status();
    } catch (e) {
      return { error: (e as Error).message };
    }
  }

  @Get('api/supported-languages')
  @ApiOperation({ summary: "Qo'llab-quvvatlanadigan tillar" })
  supportedLanguages() {
    return { languages: getSupportedLanguages() };
  }

  @Get('api/document-types')
  @ApiOperation({ summary: 'Hujjat turlari' })
  documentTypes() {
    return {
      types: [
        { code: 'DEKLARATSIYA', name: 'Bojxona deklaratsiyasi (GTD/T1/EX1)' },
        { code: 'INVOICE', name: 'Schyot-faktura / Invoice' },
        { code: 'PACKING_LIST', name: "Packing List / Joylash ro'yxati" },
        { code: 'CMR', name: 'CMR / Yuk xati' },
      ],
    };
  }
}
