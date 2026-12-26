/**
 * Multi-document Orchestrator (Python `extractor.py`).
 *
 * Strategiya:
 *   Foydalanuvchi N ta fayl yuklaydi. HAR FAYL ALOHIDA HUJJAT deb hisoblanadi.
 *   Bitta PDF (ko'p sahifali) ham — bitta hujjat.
 *
 *   Har hujjat uchun:
 *     1. PDF bo'lsa — sahifalarga ajratish
 *     2. Hujjat turi: foydalanuvchi bergan yoki GENERIC (universal)
 *     3. Har sahifa — alohida Gemini call (page-by-page, PARALLEL)
 *     4. Sahifa natijalarini merge qilish (smart merger)
 *     5. Yagona hujjat JSON
 *
 *   Yakuniy javob:
 *     {
 *       "documents": [ { source_file, document_type, page_count, extracted_data, ... }, ... ],
 *       "summary": { total_documents, total_pages, total_processing_ms, total_tokens, ... }
 *     }
 */
import { Injectable, Logger } from '@nestjs/common';
import { DocumentStatus, DocumentType, Prisma } from '@prisma/client';
import { AppConfigService } from '../config/app-config.service';
import { Semaphore } from '../common/utils/async.util';
import { GeminiService } from '../gemini/gemini.service';
import { PageImage, PageSplitterService } from '../pages/page-splitter.service';
import { PrismaService } from '../prisma/prisma.service';
import { WsManagerService } from '../websocket/ws-manager.service';
import { mergePages } from './merger';

/**
 * Nechta sahifa bir vaqtda (parallel) Gemini'ga yuborilsin.
 * Pullik Tier 1 kalit yuqori RPM (~1000+) ko'taradi — barcha sahifani (max 20)
 * BITTA parallel to'lqinda yuboradi, ya'ni umumiy vaqt = eng sekin bitta chaqiruv.
 */
const EXTRACT_CONCURRENCY = 20;

type Dict = Record<string, any>;

@Injectable()
export class ExtractorService {
  private readonly logger = new Logger('Extractor');

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly gemini: GeminiService,
    private readonly splitter: PageSplitterService,
    private readonly ws: WsManagerService,
  ) {}

  /** Background task — har faylni alohida hujjat sifatida tahlil qilish. */
  async processDocument(jobId: string, documentId: string, docTypeHint?: DocumentType | null): Promise<void> {
    try {
      const doc = await this.prisma.document.findUnique({ where: { id: documentId } });
      if (!doc) {
        this.logger.error(`Document ${documentId} not found`);
        return;
      }

      const filePaths = doc.file_paths as string[];
      const mimeTypes = doc.mime_types as string[];
      const originalFilenames = doc.original_filenames as string[];

      const totalStartMs = Date.now();

      // 1. STATUS: PROCESSING
      await this.prisma.document.update({ where: { id: doc.id }, data: { status: DocumentStatus.PROCESSING } });

      const totalFiles = filePaths.length;
      await this.ws.send(jobId, {
        type: 'STATUS_UPDATE',
        job_id: jobId,
        status: DocumentStatus.PROCESSING,
        progress_percent: 2,
        total_documents: totalFiles,
        message: `${totalFiles} ta fayl tahlilga tayyorlanmoqda...`,
      });

      // 2. Har fayl uchun alohida hujjat tahlili
      const documentsResults: Dict[] = [];
      let allPagesProcessed = 0;
      let totalTokensGrand = 0;

      // Tur: foydalanuvchi bermagan bo'lsa GENERIC (universal — hammasini o'qiydi).
      const resolvedDocType: DocumentType =
        docTypeHint && docTypeHint !== DocumentType.UNKNOWN ? docTypeHint : DocumentType.GENERIC;

      // ---- PRE-PASS: barcha fayllarni sahifaga bo'lib, BARCHA sahifalarni PARALLEL
      // Gemini'ga yuboramiz. Natija keshlanadi, asosiy sikl esa keshdan o'qib WS/DB/merge qiladi.
      const filePages = new Map<number, PageImage[]>();
      const fileSplitError = new Map<number, string>();
      for (let fi = 1; fi <= totalFiles; fi++) {
        const name = originalFilenames[fi - 1];
        try {
          filePages.set(
            fi,
            await this.splitter.splitDocuments([
              { rel_path: filePaths[fi - 1], mime_type: mimeTypes[fi - 1], original_filename: name },
            ]),
          );
        } catch (e) {
          this.logger.error(`Split xato (${name}): ${(e as Error).message}`);
          fileSplitError.set(fi, (e as Error).message);
        }
      }

      // Juda uzun PDF'lar — faqat birinchi N sahifa olinadi; foydalanuvchiga ogohlantirish
      const warnings: string[] = [];
      for (const [fi, pages] of filePages) {
        const from = pages[0]?.truncatedFrom;
        if (from) {
          warnings.push(
            `${originalFilenames[fi - 1]}: ${from} sahifadan faqat birinchi ${pages.length} tasi tahlil qilindi`,
          );
        }
      }
      for (const w of warnings) {
        await this.ws.send(jobId, { type: 'WARNING', job_id: jobId, message: w });
      }

      // Concurrent extraction — har (fileIdx, pageIndex) uchun bir marta
      const extractCache = new Map<string, [Dict | null, number]>();
      const cacheKey = (fi: number, pi: number) => `${fi}:${pi}`;
      const sem = new Semaphore(EXTRACT_CONCURRENCY);

      const extractOne = (fi: number, fname: string, page: PageImage, nPages: number) =>
        sem.run(async () => {
          for (const attempt of [1, 2]) {
            try {
              const [data, tokensUsed] = await this.gemini.extractPage({
                image: page.image,
                docType: resolvedDocType,
                pageIndex: page.pageIndex,
                totalPages: nPages,
                sourceFile: fname,
                sourcePage: page.sourcePage,
              });
              extractCache.set(cacheKey(fi, page.pageIndex), [data, tokensUsed]);
              return;
            } catch (e) {
              if (attempt === 1) {
                this.logger.warn(`Sahifa ${page.pageIndex} xato (${fname}), retry: ${(e as Error).message}`);
                continue;
              }
              this.logger.warn(`Sahifa ${page.pageIndex} yakuniy xato (${fname}): ${(e as Error).message}`);
              extractCache.set(cacheKey(fi, page.pageIndex), [null, 0]);
            }
          }
        });

      const tasks: Promise<void>[] = [];
      for (let fi = 1; fi <= totalFiles; fi++) {
        const pages = filePages.get(fi) ?? [];
        for (const page of pages) tasks.push(extractOne(fi, originalFilenames[fi - 1], page, pages.length));
      }
      this.logger.log(`Parallel extraction: ${tasks.length} sahifa, concurrency=${EXTRACT_CONCURRENCY}`);
      await Promise.all(tasks);

      for (let fileIdx = 1; fileIdx <= totalFiles; fileIdx++) {
        const name = originalFilenames[fileIdx - 1];
        const docProgressBase = Math.floor(((fileIdx - 1) / totalFiles) * 95);
        const docProgressTop = Math.floor((fileIdx / totalFiles) * 95);

        await this.ws.send(jobId, {
          type: 'DOCUMENT_STARTED',
          job_id: jobId,
          progress_percent: docProgressBase,
          document_index: fileIdx,
          total_documents: totalFiles,
          source_file: name,
          message: `Hujjat ${fileIdx}/${totalFiles}: ${name} — boshlanmoqda...`,
        });

        // Pre-pass'da split qilingan — keshdan olamiz
        if (fileSplitError.has(fileIdx)) {
          documentsResults.push({
            document_index: fileIdx,
            source_file: name,
            document_type: 'UNKNOWN',
            page_count: 0,
            status: 'FAILED',
            error: `Faylni sahifaga bo'lishda xato: ${fileSplitError.get(fileIdx)}`,
            extracted_data: null,
          });
          continue;
        }

        const pages = filePages.get(fileIdx) ?? [];
        const totalPages = pages.length;
        const docTypeForThis = resolvedDocType;

        await this.ws.send(jobId, {
          type: 'PROGRESS',
          job_id: jobId,
          progress_percent: docProgressBase + 4,
          document_index: fileIdx,
          total_documents: totalFiles,
          document_type: docTypeForThis,
          source_file: name,
          total_pages: totalPages,
          message: `Hujjat ${fileIdx} (${docTypeForThis}): ${totalPages} sahifa tahlil qilinadi...`,
        });

        // 2b. Page-by-page (natijalar keshdan)
        const perPageResults: Dict[] = [];
        let docTokens = 0;
        const docStartMs = Date.now();

        for (const page of pages) {
          const pageProgress =
            docProgressBase +
            4 +
            Math.floor(((page.pageIndex - 1) / totalPages) * (docProgressTop - docProgressBase - 4));

          await this.ws.send(jobId, {
            type: 'PAGE_STARTED',
            job_id: jobId,
            progress_percent: pageProgress,
            document_index: fileIdx,
            total_documents: totalFiles,
            source_file: name,
            page_number: page.pageIndex,
            total_pages: totalPages,
            message: `Hujjat ${fileIdx} (${docTypeForThis}) — sahifa ${page.pageIndex}/${totalPages}...`,
          });

          const [data, tokensUsed] = extractCache.get(cacheKey(fileIdx, page.pageIndex)) ?? [null, 0];

          if (data === null) {
            await this.ws.send(jobId, {
              type: 'PAGE_FAILED',
              job_id: jobId,
              document_index: fileIdx,
              total_documents: totalFiles,
              page_number: page.pageIndex,
              total_pages: totalPages,
              message: `Sahifa ${page.pageIndex} muvaffaqiyatsiz: extraction muvaffaqiyatsiz`,
            });
            perPageResults.push({});
            continue;
          }

          perPageResults.push(data);
          docTokens += tokensUsed;
          allPagesProcessed += 1;
          await this.prisma.document.update({
            where: { id: doc.id },
            data: { pages_processed: allPagesProcessed },
          });

          await this.ws.send(jobId, {
            type: 'PAGE_COMPLETED',
            job_id: jobId,
            progress_percent:
              pageProgress + Math.max(1, Math.floor((docProgressTop - docProgressBase - 4) / totalPages)),
            document_index: fileIdx,
            total_documents: totalFiles,
            source_file: name,
            page_number: page.pageIndex,
            total_pages: totalPages,
            message: `Hujjat ${fileIdx} — sahifa ${page.pageIndex}/${totalPages} tugadi`,
          });
        }

        // 2c. Merge — bir hujjat sahifalari
        const mergedForDoc = mergePages(perPageResults, docTypeForThis);
        const docElapsed = Date.now() - docStartMs;
        totalTokensGrand += docTokens;

        documentsResults.push({
          document_index: fileIdx,
          source_file: name,
          document_type: docTypeForThis,
          page_count: totalPages,
          status: perPageResults.some((r) => r && Object.keys(r).length > 0) ? 'COMPLETED' : 'FAILED',
          processing_ms: docElapsed,
          tokens_used: docTokens,
          extracted_data: mergedForDoc,
        });

        await this.ws.send(jobId, {
          type: 'DOCUMENT_COMPLETED',
          job_id: jobId,
          progress_percent: docProgressTop,
          document_index: fileIdx,
          total_documents: totalFiles,
          document_type: docTypeForThis,
          source_file: name,
          message: `Hujjat ${fileIdx}/${totalFiles} (${docTypeForThis}) tugadi: ${totalPages} sahifa, ${docElapsed}ms`,
        });
      }

      // 3. Save final result
      const totalElapsed = Date.now() - totalStartMs;
      const summary = {
        total_documents: totalFiles,
        total_pages: allPagesProcessed,
        total_processing_ms: totalElapsed,
        total_tokens: totalTokensGrand,
        planned_pages: [...filePages.values()].reduce((n, p) => n + p.length, 0),
        successful_documents: documentsResults.filter((d) => d.status === 'COMPLETED').length,
        failed_documents: documentsResults.filter((d) => d.status === 'FAILED').length,
        warnings,
      };

      // Hech bir hujjat o'qilmagan bo'lsa — butun ish FAILED (xato sababi bilan)
      const allFailed = summary.successful_documents === 0;
      const lastGeminiError = this.gemini.lastError?.() ?? null;
      const failMessage = allFailed
        ? documentsResults.map((d) => d.error).filter(Boolean).join('; ') ||
          lastGeminiError ||
          "Hech bir sahifani o'qib bo'lmadi"
        : null;
      const finalStatus = allFailed ? DocumentStatus.FAILED : DocumentStatus.COMPLETED;
      // Hujjat turi: barcha hujjatlar bir xil bo'lsa — o'sha
      const types = [...new Set(documentsResults.map((d) => d.document_type).filter((t) => t && t !== 'UNKNOWN'))];
      const topType = types.length === 1 ? (types[0] as DocumentType) : undefined;

      const updated = await this.prisma.document.update({
        where: { id: doc.id },
        data: {
          extracted_data: { documents: documentsResults, summary } as Prisma.InputJsonValue,
          extracted_pages: documentsResults.map((d) => ({
            document_index: d.document_index,
            source_file: d.source_file,
            document_type: d.document_type,
            status: d.status,
          })) as Prisma.InputJsonValue,
          status: finalStatus,
          error_message: failMessage,
          ...(topType ? { document_type: topType } : {}),
          processed_at: new Date(),
          ai_model_used: this.config.geminiModel,
          processing_ms: totalElapsed,
          tokens_used: totalTokensGrand,
          total_pages: summary.planned_pages,
          pages_processed: allPagesProcessed,
        },
      });

      if (allFailed) {
        await this.ws.send(jobId, {
          type: 'FAILED',
          job_id: jobId,
          status: DocumentStatus.FAILED,
          error: failMessage,
          data: { document_id: updated.id, documents: documentsResults, summary },
        });
        return;
      }

      // 4. COMPLETED event
      await this.ws.send(jobId, {
        type: 'COMPLETED',
        job_id: jobId,
        status: DocumentStatus.COMPLETED,
        progress_percent: 100,
        total_documents: totalFiles,
        message: `Tugadi! ${totalFiles} ta hujjat, ${allPagesProcessed} sahifa, ${totalElapsed}ms`,
        data: { document_id: updated.id, documents: documentsResults, summary },
      });
    } catch (e) {
      const msg = (e as Error).message ?? String(e);
      this.logger.error(`Process failed: ${msg}`, (e as Error).stack);
      // DB'da ham FAILED deb belgilaymiz (Python versiyada hujjat PROCESSING holatida qolib ketardi)
      await this.prisma.document
        .update({ where: { id: documentId }, data: { status: DocumentStatus.FAILED, error_message: msg } })
        .catch(() => undefined);
      await this.ws.send(jobId, { type: 'FAILED', job_id: jobId, status: DocumentStatus.FAILED, error: msg });
    }
  }
}
