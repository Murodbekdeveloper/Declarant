/**
 * POST /api/upload — bir nechta fayl yuklash + processing boshlash (Python `api/upload.py`).
 * Returns: job_id + websocket_url + total_pages
 */
import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Logger,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DocumentStatus, DocumentType } from '@prisma/client';
import { randomUUID } from 'crypto';
import { memoryStorage } from 'multer';
import { ExtractorService } from '../extraction/extractor.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageError, StorageService } from '../storage/storage.service';

const MAX_FILES = 20;

/** multer `originalname`ni latin1 sifatida o'qiydi — UTF-8 (kirill, xitoy) nomlarni tiklaymiz. */
function decodeFilename(name: string): string {
  try {
    const decoded = Buffer.from(name, 'latin1').toString('utf8');
    return decoded.includes('\uFFFD') ? name : decoded;
  } catch {
    return name;
  }
}

@ApiTags('upload')
@Controller('api')
export class UploadController {
  private readonly logger = new Logger('Upload');

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly extractor: ExtractorService,
  ) {}

  @Post('upload')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Bir nechta fayl yuklash',
    description:
      "6 ta JPG → 6 sahifa; 1 ta PDF (3 sahifa) → 3 sahifa; aralash: 2 PDF + 3 JPG → barchasi. " +
      "Backend o'zi sahifalarga ajratib alohida tahlil qiladi.",
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['files'],
      properties: {
        files: { type: 'array', items: { type: 'string', format: 'binary' } },
        document_type: { type: 'string', enum: ['DEKLARATSIYA', 'INVOICE', 'PACKING_LIST', 'CMR', 'GENERIC'] },
      },
    },
  })
  @UseInterceptors(FilesInterceptor('files', 100, { storage: memoryStorage() }))
  async upload(
    @UploadedFiles() files: Express.Multer.File[] | undefined,
    @Body('document_type') documentType?: string,
  ) {
    if (!files || !files.length) throw new BadRequestException("Hech qanday fayl yuklanmadi");
    if (files.length > MAX_FILES) throw new BadRequestException(`Juda ko'p fayl: ${files.length} > ${MAX_FILES}`);

    const filePaths: string[] = [];
    const mimeTypes: string[] = [];
    const originalFilenames: string[] = [];
    let totalSize = 0;

    try {
      for (const file of files) {
        const filename = decodeFilename(file.originalname || '');
        if (!filename) throw new BadRequestException("Fayl nomi bo'sh");

        const ct = file.mimetype || '';
        if (!ct || !(ct.startsWith('image/') || ct.startsWith('application/pdf'))) {
          throw new BadRequestException(`Qo'llab-quvvatlanmaydigan format: ${filename} (${ct})`);
        }

        const [relPath, size] = await this.storage.saveUpload(file.buffer, filename);
        filePaths.push(relPath);
        mimeTypes.push(ct);
        originalFilenames.push(filename);
        totalSize += size;
      }
    } catch (e) {
      // Yuklangan fayllarni tozalash
      await this.storage.deleteFiles(filePaths);
      if (e instanceof StorageError) throw new BadRequestException(e.message);
      throw e;
    }

    // Type hint parse
    let docTypeHint: DocumentType = DocumentType.UNKNOWN;
    if (documentType) {
      const up = documentType.toUpperCase();
      if (!(Object.values(DocumentType) as string[]).includes(up)) {
        await this.storage.deleteFiles(filePaths);
        throw new BadRequestException(`Noma'lum hujjat turi: ${documentType}`);
      }
      docTypeHint = up as DocumentType;
    }

    // Create DB record
    const jobId = randomUUID().replace(/-/g, '');
    const doc = await this.prisma.document.create({
      data: {
        job_id: jobId,
        document_type: docTypeHint,
        status: DocumentStatus.PENDING,
        file_paths: filePaths,
        mime_types: mimeTypes,
        original_filenames: originalFilenames,
        total_size_bytes: totalSize,
        total_pages: filePaths.length, // Boshlang'ich — PDF split'dan keyin yangilanadi
      },
    });

    // Background processing (javobdan keyin boshlanadi — FastAPI BackgroundTasks kabi)
    setImmediate(() => {
      void this.extractor.processDocument(jobId, doc.id, docTypeHint);
    });

    this.logger.log(
      `Upload: job=${jobId} files=${files.length} size=${Math.floor(totalSize / 1024)}KB type=${docTypeHint}`,
    );

    return {
      job_id: jobId,
      document_id: doc.id,
      websocket_url: `/ws/process/${jobId}`,
      status: DocumentStatus.PENDING,
      total_pages: filePaths.length,
    };
  }
}
