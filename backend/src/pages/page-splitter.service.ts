/**
 * Bir nechta yuklangan fayl (PDF + JPG aralash) — bitta "sahifalar oqimi"ga aylantirish.
 * Python `page_splitter.py` ekvivalenti.
 *
 * Misol:
 *   Input:  [contract.pdf (3 sahifa), photo1.jpg, photo2.jpg]
 *   Output: [
 *     { pageIndex: 1, sourceFile: "contract.pdf", sourcePage: 1, image },
 *     { pageIndex: 2, sourceFile: "contract.pdf", sourcePage: 2, image },
 *     { pageIndex: 3, sourceFile: "contract.pdf", sourcePage: 3, image },
 *     { pageIndex: 4, sourceFile: "photo1.jpg",   sourcePage: 1, image },
 *     { pageIndex: 5, sourceFile: "photo2.jpg",   sourcePage: 1, image },
 *   ]
 *
 * PIL.Image o'rniga har sahifa RGB JPEG (buffer) ko'rinishida saqlanadi —
 * Gemini'ga `inlineData` sifatida to'g'ridan-to'g'ri yuboriladi.
 */
import { Injectable, Logger } from '@nestjs/common';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import sharp from 'sharp';
import { AppConfigService } from '../config/app-config.service';
import { StorageService } from '../storage/storage.service';

export class SplitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SplitError';
  }
}

/** Bitta tahlil qilinadigan sahifa (rasm + metadata). */
export interface PageImage {
  pageIndex: number; // Umumiy tartib (1-based)
  sourceFile: string; // original filename (audit uchun)
  sourcePage: number; // source faylda nechinchi sahifa
  image: SourceImage;
  /** PDF sahifalari chegaradan ko'p bo'lsa — asl fayldagi jami sahifa soni (qolganlari tashlab ketildi). */
  truncatedFrom?: number;
}

export interface SourceImage {
  mimeType: 'image/jpeg';
  data: Buffer;
}

export interface FileRecord {
  rel_path: string;
  mime_type?: string | null;
  original_filename?: string | null;
}

const JPEG_QUALITY = 92;

// pdfjs-dist v5 faqat ESM — CommonJS'dan dinamik import qilamiz (TS buni require'ga aylantirmasin).
// eslint-disable-next-line @typescript-eslint/no-implied-eval
const dynamicImport = new Function('specifier', 'return import(specifier)') as (s: string) => Promise<any>;
let pdfjsPromise: Promise<any> | null = null;
function loadPdfjs(): Promise<any> {
  if (!pdfjsPromise) pdfjsPromise = dynamicImport('pdfjs-dist/legacy/build/pdf.mjs');
  return pdfjsPromise;
}

@Injectable()
export class PageSplitterService {
  private readonly logger = new Logger(PageSplitterService.name);

  constructor(
    private readonly config: AppConfigService,
    private readonly storage: StorageService,
  ) {}

  private isPdfBytes(bytes: Buffer, mimeType?: string | null): boolean {
    if (bytes.subarray(0, 4).toString('latin1') === '%PDF') return true;
    return !!mimeType && mimeType.toLowerCase().includes('pdf');
  }

  private async pdfToImages(pdfBytes: Buffer, maxPages?: number): Promise<SourceImage[] & { totalPages?: number }> {
    const pdfjs = await loadPdfjs();
    let pdf: any;
    try {
      pdf = await pdfjs.getDocument({
        data: new Uint8Array(pdfBytes),
        isEvalSupported: false,
        useSystemFonts: true,
        disableFontFace: true,
        verbosity: 0,
      }).promise;
    } catch (e) {
      throw new SplitError(`PDF ochilmadi: ${(e as Error).message}`);
    }

    const total: number = pdf.numPages;
    const limit = Math.min(total, maxPages ?? this.config.maxPdfPages);
    if (total > limit) {
      this.logger.warn(`PDF ${total} sahifa — birinchi ${limit} olinadi`);
    }

    const scale = this.config.pdfRenderDpi / 72.0;
    const images: SourceImage[] & { totalPages?: number } = [];
    images.totalPages = total;
    try {
      for (let i = 1; i <= limit; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale });
        // pdfjs'ning o'z Node canvasFactory'si (@napi-rs/canvas) — versiya mosligi kafolatlangan
        const { canvas, context } = pdf.canvasFactory.create(
          Math.ceil(viewport.width),
          Math.ceil(viewport.height),
        );
        // PDF fon oq bo'lsin (pdfium render kabi)
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: context, canvas, viewport }).promise;
        const jpeg: Buffer = await canvas.encode('jpeg', JPEG_QUALITY);
        images.push({ mimeType: 'image/jpeg', data: Buffer.from(jpeg) });
        pdf.canvasFactory.destroy({ canvas, context });
        page.cleanup();
      }
    } finally {
      await pdf.destroy();
    }

    if (!images.length) throw new SplitError("PDF'da sahifalar o'qilmadi");
    return images;
  }

  /** Har qanday rasm (jpg/png/webp/tiff/bmp) → RGB JPEG. */
  private async imageBytesToJpeg(bytes: Buffer): Promise<SourceImage> {
    try {
      const data = await sharp(bytes, { failOn: 'none' })
        .rotate() // EXIF orientatsiyasini hisobga olish
        .flatten({ background: '#ffffff' })
        .toColourspace('srgb')
        .jpeg({ quality: JPEG_QUALITY })
        .toBuffer();
      return { mimeType: 'image/jpeg', data };
    } catch (sharpErr) {
      // sharp BMP'ni o'qiy olmaydi — Skia (napi-rs/canvas) orqali urinamiz
      try {
        const img = await loadImage(bytes);
        const canvas = createCanvas(img.width, img.height);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, img.width, img.height);
        ctx.drawImage(img, 0, 0);
        const jpeg = await canvas.encode('jpeg', JPEG_QUALITY);
        return { mimeType: 'image/jpeg', data: Buffer.from(jpeg) };
      } catch {
        throw new SplitError(`Rasm yuklanmadi: ${(sharpErr as Error).message}`);
      }
    }
  }

  /**
   * fileRecords: [
   *   { rel_path: "2026/06/abc.pdf", mime_type: "application/pdf", original_filename: "doc.pdf" },
   *   { rel_path: "2026/06/def.jpg", mime_type: "image/jpeg",      original_filename: "p1.jpg"  },
   * ]
   * Returns: PageImage[] — global tartiblangan
   */
  async splitDocuments(fileRecords: FileRecord[]): Promise<PageImage[]> {
    const pages: PageImage[] = [];
    let pageIndex = 0;

    for (const rec of fileRecords) {
      const bytes = await this.storage.readFileBytes(rec.rel_path);
      const originalFilename = rec.original_filename || rec.rel_path;

      if (this.isPdfBytes(bytes, rec.mime_type)) {
        // PDF → bir nechta sahifa
        const imgs = await this.pdfToImages(bytes);
        const truncatedFrom = imgs.totalPages && imgs.totalPages > imgs.length ? imgs.totalPages : undefined;
        imgs.forEach((image, idx) => {
          pageIndex += 1;
          pages.push({ pageIndex, sourceFile: originalFilename, sourcePage: idx + 1, image, truncatedFrom });
        });
      } else {
        // Image → 1 ta sahifa
        const image = await this.imageBytesToJpeg(bytes);
        pageIndex += 1;
        pages.push({ pageIndex, sourceFile: originalFilename, sourcePage: 1, image });
      }
    }

    if (!pages.length) throw new SplitError('Hech qanday sahifa olinmadi');
    return pages;
  }
}
