/**
 * Google Gemini Vision API wrapper (Python `gemini_service.py`).
 *
 * Yondashuv: PAGE-BY-PAGE EXTRACTION
 *   - Har sahifa alohida API call
 *   - Har sahifa o'z fokuslangan promptini oladi (sahifa N/M)
 *   - Backend merger natijalarni birlashtiradi
 */
import { Injectable, Logger } from '@nestjs/common';
import { AI_ERRORS } from './friendly-error';
import { DocumentType } from '@prisma/client';
import { AppConfigService } from '../config/app-config.service';
import { parseJsonResponse } from '../common/utils/json-response.parser';
import type { SourceImage } from '../pages/page-splitter.service';
import { GeminiClientError, GeminiClientService } from './gemini-client.service';
import { DOC_TYPE_DETECTION_PROMPT, getExtractionPromptForPage } from './prompts';

export class GeminiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeminiError';
  }
}

export interface ExtractPageParams {
  image: SourceImage;
  docType: DocumentType;
  pageIndex: number;
  totalPages: number;
  sourceFile?: string | null;
  sourcePage?: number | null;
}

@Injectable()
export class GeminiService {
  private readonly logger = new Logger('GeminiService');

  constructor(
    private readonly config: AppConfigService,
    private readonly client: GeminiClientService,
  ) {}

  /** Oxirgi AI xatosi (foydalanuvchi tushunadigan matn). */
  lastError(): string | null {
    return this.client.lastFriendlyError;
  }

  private ensureConfigured(): void {
    if (!this.config.geminiApiKey) {
      this.client.lastFriendlyError = AI_ERRORS.noKey;
      throw new GeminiError(AI_ERRORS.noKey);
    }
  }

  private parse(text: string): Record<string, any> {
    try {
      return parseJsonResponse(text);
    } catch (e) {
      this.logger.error(`JSON parse failed. Raw[:1500]: ${text.slice(0, 1500)}`);
      throw new GeminiError((e as Error).message);
    }
  }

  /**
   * Hujjat turini aniqlash — odatda 1-sahifa rasmidan.
   * Returns: [docType, confidencePercent, reasoning]
   */
  async detectDocumentType(image: SourceImage): Promise<[DocumentType, number, string]> {
    this.ensureConfigured();
    let response;
    try {
      response = await this.client.generateContent([DOC_TYPE_DETECTION_PROMPT, image], {
        temperature: 0.1,
        response_mime_type: 'application/json',
      });
    } catch (e) {
      throw new GeminiError(e instanceof GeminiClientError ? e.message : String(e));
    }
    if (!response.text) throw new GeminiError("Gemini bo'sh javob qaytardi (detect)");

    const data = this.parse(response.text);
    const raw = String(data.document_type ?? 'UNKNOWN');
    const docType = (Object.values(DocumentType) as string[]).includes(raw)
      ? (raw as DocumentType)
      : DocumentType.UNKNOWN;
    const confidence = parseInt(String(data.confidence ?? 0), 10) || 0;
    const reasoning = String(data.reasoning ?? '');
    return [docType, confidence, reasoning];
  }

  /**
   * Bitta sahifani tahlil qilish.
   * Returns: [extractedData, tokensUsed, elapsedMs]
   */
  async extractPage(p: ExtractPageParams): Promise<[Record<string, any>, number, number]> {
    this.ensureConfigured();

    if (p.docType === DocumentType.UNKNOWN) {
      throw new GeminiError("UNKNOWN turidagi hujjatdan ma'lumot chiqarib bo'lmaydi");
    }

    let prompt = getExtractionPromptForPage(p.docType, p.pageIndex, p.totalPages, p.sourceFile, p.sourcePage);
    // TEZLIK: mapping bosqichi baribir rasmlarni o'zi qaytadan o'qiydi va raw_text'ni
    // 300 belgigacha kesadi — shuning uchun bu yerda to'liq matn dumpini SO'RAMAYMIZ.
    prompt +=
      '\n\n⚡ TEZLIK QOIDASI: Javobni IXCHAM qil. "raw_text" maydonini QO\'SHMA ' +
      "(yoki bo'sh qoldir). Faqat aniq strukturalangan maydonlarni (raqamlar, sanalar, " +
      "ismlar, manzillar, identifikatorlar) JSON'ga chiqar. Izoh yozma.";

    const start = Date.now();
    let response;
    try {
      response = await this.client.generateContent([prompt, p.image], {
        temperature: 0.1,
        response_mime_type: 'application/json',
        max_output_tokens: 32768, // Pro modelda "thinking" tokenlari ham shu limitga kiradi
      });
    } catch (e) {
      throw new GeminiError(e instanceof GeminiClientError ? e.message : String(e));
    }
    const elapsedMs = Date.now() - start;
    this.logger.log(`Gemini extract ${p.docType} page ${p.pageIndex}/${p.totalPages}: ${elapsedMs}ms`);

    if (!response.text) throw new GeminiError(`Sahifa ${p.pageIndex} uchun bo'sh javob`);

    const data = this.parse(response.text);
    const tokens = (response.usage?.promptTokenCount ?? 0) + (response.usage?.candidatesTokenCount ?? 0);
    return [data, tokens, elapsedMs];
  }
}
