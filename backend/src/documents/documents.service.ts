import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { ListDocumentsQuery } from './dto/list-documents.query';

/** Ro'yxat uchun qisqa ko'rinish (Python `DocumentListItem`). */
const LIST_SELECT = {
  id: true,
  job_id: true,
  document_type: true,
  status: true,
  total_pages: true,
  pages_processed: true,
  original_filenames: true,
  created_at: true,
} satisfies Prisma.DocumentSelect;

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger('Documents');

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  list(q: ListDocumentsQuery) {
    return this.prisma.document.findMany({
      where: {
        ...(q.status ? { status: q.status } : {}),
        ...(q.document_type ? { document_type: q.document_type } : {}),
      },
      orderBy: { created_at: 'desc' },
      skip: q.skip ?? 0,
      take: q.limit ?? 50,
      select: LIST_SELECT,
    });
  }

  async getById(id: string) {
    const doc = await this.prisma.document.findUnique({ where: { id } });
    if (!doc) throw new NotFoundException('Hujjat topilmadi');
    return doc;
  }

  async getByJob(jobId: string) {
    const doc = await this.prisma.document.findUnique({ where: { job_id: jobId } });
    if (!doc) throw new NotFoundException('Job topilmadi');
    return doc;
  }

  async delete(id: string): Promise<void> {
    const doc = await this.getById(id);
    try {
      await this.storage.deleteFiles((doc.file_paths as string[]) ?? []);
    } catch (e) {
      this.logger.warn(`File delete failed: ${(e as Error).message}`);
    }
    await this.prisma.document.delete({ where: { id } });
  }
}
