import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import * as path from 'path';
import { AppConfigService } from '../config/app-config.service';

export const SUPPORTED_EXTS = new Set(['.jpg', '.jpeg', '.png', '.pdf', '.webp', '.bmp', '.tiff', '.tif']);

export class StorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageError';
  }
}

/** Fayllarni `uploads/YYYY/MM/<uuid>.<ext>` ko'rinishida saqlash (Python `storage.py`). */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(private readonly config: AppConfigService) {}

  private get uploadRoot(): string {
    return path.resolve(this.config.uploadDir);
  }

  /** uploads/YYYY/MM/<uuid>.<ext> formatida yo'l qaytaradi: [absPath, relPath]. */
  private async getUploadPath(filename: string, allowed: Set<string> = SUPPORTED_EXTS): Promise<[string, string]> {
    const now = new Date();
    const ext = path.extname(filename).toLowerCase() || '.bin';
    if (!allowed.has(ext)) {
      throw new StorageError(`Qo'llab-quvvatlanmaydigan format: ${ext}`);
    }
    const newName = `${randomUUID().replace(/-/g, '')}${ext}`;
    const relPath = path.posix.join(
      String(now.getUTCFullYear()),
      String(now.getUTCMonth() + 1).padStart(2, '0'),
      newName,
    );
    const absPath = path.join(this.uploadRoot, relPath);
    await fs.mkdir(path.dirname(absPath), { recursive: true });
    return [absPath, relPath];
  }

  /** Faylni saqlash. Qaytaradi: [relativePath, fileSizeBytes]. */
  async saveUpload(buffer: Buffer, filename: string, allowed?: Set<string>): Promise<[string, number]> {
    const maxBytes = this.config.maxFileSizeMb * 1024 * 1024;
    if (buffer.length > maxBytes) {
      throw new StorageError(`Fayl juda katta (${buffer.length} > ${maxBytes} bytes)`);
    }
    const [absPath, relPath] = await this.getUploadPath(filename, allowed);
    await fs.writeFile(absPath, buffer);
    return [relPath, buffer.length];
  }

  getAbsolutePath(relPath: string): string {
    const abs = path.resolve(this.uploadRoot, relPath);
    // Path traversal himoyasi
    if (abs !== this.uploadRoot && !abs.startsWith(this.uploadRoot + path.sep)) {
      throw new StorageError(`Noto'g'ri fayl yo'li: ${relPath}`);
    }
    return abs;
  }

  async readFileBytes(relPath: string): Promise<Buffer> {
    return fs.readFile(this.getAbsolutePath(relPath));
  }

  async deleteFile(relPath: string): Promise<boolean> {
    try {
      await fs.unlink(this.getAbsolutePath(relPath));
      return true;
    } catch {
      return false;
    }
  }

  /** Bir nechta faylni o'chirish. */
  async deleteFiles(relPaths: string[]): Promise<number> {
    let count = 0;
    for (const p of relPaths) {
      if (await this.deleteFile(p)) count++;
    }
    return count;
  }
}
