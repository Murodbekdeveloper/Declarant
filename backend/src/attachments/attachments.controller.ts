/**
 * Qo'shimcha hujjat fayllari (CMR, invoys, sertifikat va h.k.):
 *   POST   /api/attachments?declaration_id=   — fayl yuklash (multipart, `file`)
 *   GET    /api/attachments/:id/download      — faylni yuklab olish
 *   DELETE /api/attachments/:id               — o'chirish
 */
import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { StorageError, StorageService } from '../storage/storage.service';

/** Biriktirish mumkin bo'lgan formatlar. */
export const ATTACHMENT_EXTS = new Set([
  '.pdf', '.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff', '.bmp',
  '.doc', '.docx', '.xls', '.xlsx', '.txt', '.csv', '.zip',
]);

function decodeFilename(name: string): string {
  try {
    const decoded = Buffer.from(name, 'latin1').toString('utf8');
    return decoded.includes('\uFFFD') ? name : decoded;
  } catch {
    return name;
  }
}

export class AttachmentQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  declaration_id?: string;
}

@ApiTags('attachments')
@Controller('api/attachments')
export class AttachmentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  @Post()
  @HttpCode(200)
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  async upload(@UploadedFile() file: Express.Multer.File | undefined, @Query() q: AttachmentQuery) {
    if (!file) throw new BadRequestException('Fayl yuborilmadi');
    const name = decodeFilename(file.originalname || 'fayl');
    const ext = path.extname(name).toLowerCase();
    if (!ATTACHMENT_EXTS.has(ext)) throw new BadRequestException(`Qo'llab-quvvatlanmaydigan format: ${ext || '?'}`);
    if (q.declaration_id) {
      const exists = await this.prisma.declaration.count({ where: { id: q.declaration_id } });
      if (!exists) throw new NotFoundException('Deklaratsiya topilmadi');
    }
    let rel: string;
    let size: number;
    try {
      [rel, size] = await this.storage.saveUpload(file.buffer, name, ATTACHMENT_EXTS);
    } catch (e) {
      if (e instanceof StorageError) throw new BadRequestException(e.message);
      throw e;
    }
    const a = await this.prisma.attachment.create({
      data: {
        declaration_id: q.declaration_id ?? null,
        original_name: name,
        mime_type: file.mimetype || null,
        size_bytes: size,
        file_path: rel,
      },
    });
    return { id: a.id, original_name: a.original_name, size_bytes: a.size_bytes, mime_type: a.mime_type, created_at: a.created_at };
  }

  @Get(':id/download')
  async download(@Param('id', new ParseUUIDPipe()) id: string, @Res() res: Response) {
    const a = await this.prisma.attachment.findUnique({ where: { id } });
    if (!a) throw new NotFoundException('Fayl topilmadi');
    const abs = this.storage.getAbsolutePath(a.file_path);
    res.setHeader('Content-Type', a.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(a.original_name)}`);
    res.sendFile(abs, (err) => {
      if (err && !res.headersSent) res.status(404).json({ detail: 'Fayl diskda topilmadi' });
    });
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', new ParseUUIDPipe()) id: string): Promise<void> {
    const a = await this.prisma.attachment.findUnique({ where: { id } });
    if (!a) throw new NotFoundException('Fayl topilmadi');
    await this.prisma.attachment.delete({ where: { id } });
    await this.storage.deleteFile(a.file_path).catch(() => false);
  }
}
