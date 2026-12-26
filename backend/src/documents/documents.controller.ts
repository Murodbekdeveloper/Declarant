/**
 * GET    /api/documents                 — barchasi
 * GET    /api/documents/:documentId     — bittasi
 * GET    /api/documents/by-job/:jobId   — job_id bilan
 * DELETE /api/documents/:documentId     — o'chirish (fayllari bilan)
 */
import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DocumentsService } from './documents.service';
import { ListDocumentsQuery } from './dto/list-documents.query';

@ApiTags('documents')
@Controller('api/documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get()
  @ApiOperation({ summary: "Hujjatlar ro'yxati" })
  list(@Query() q: ListDocumentsQuery) {
    return this.documents.list(q);
  }

  @Get('by-job/:jobId')
  @ApiOperation({ summary: 'job_id bo\'yicha hujjat' })
  getByJob(@Param('jobId') jobId: string) {
    return this.documents.getByJob(jobId);
  }

  @Get(':documentId')
  @ApiOperation({ summary: 'Bitta hujjat' })
  getOne(@Param('documentId', new ParseUUIDPipe()) id: string) {
    return this.documents.getById(id);
  }

  @Delete(':documentId')
  @HttpCode(204)
  @ApiOperation({ summary: "Hujjatni o'chirish" })
  async remove(@Param('documentId', new ParseUUIDPipe()) id: string): Promise<void> {
    await this.documents.delete(id);
  }
}
