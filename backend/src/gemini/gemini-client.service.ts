/**
 * Gemini Client — Key + Model rotation engine (Python `gemini_client.py` ekvivalenti).
 *
 * Vazifa:
 *   - Bir API key 429 (rate limit) bo'lsa, AVTOMATIK keyingi key'ga o'tib
 *     O'SHA chaqiruvni qaytadan yuboradi (uzilish bo'lmasin)
 *   - Agar barcha keylar limit bo'lsa, model fallback'ga o'tadi
 *   - Foydalanuvchi hech narsani sezmaydi — natija keladi
 *
 * Rotation tartibi:
 *   Key 1 + Model A → 429? → Key 2 + Model A → 429? → ... → Key N + Model A
 *                                                                 ↓ 429?
 *                                             Key 1 + Model B → ... va h.k.
 *
 * Eslatmalar:
 *   - 429 kelganda kalit "lock" qilinadi (ma'lum vaqtga ishlatilmaydi)
 *   - Reset vaqti xato matnidagi "retry in X" dan olinadi
 *   - Boshqa xatolar (500, network) — qayta urinish boshqacha
 *   - Python'dan farqli: har kalit uchun alohida SDK klient (global state yo'q → race yo'q)
 */
import { Injectable, Logger } from '@nestjs/common';
import { AI_ERRORS, friendlyAiError } from './friendly-error';
import { GoogleGenAI, type Part } from '@google/genai';
import { AppConfigService } from '../config/app-config.service';
import { sleep } from '../common/utils/async.util';
import type { SourceImage } from '../pages/page-splitter.service';

/** Barcha kalitlar cooldown'da bo'lsa, shuncha sekunddan kam kutish kerak bo'lsa kutib turamiz. */
const MAX_BLOCKED_WAIT_SECONDS = 70;

export class GeminiClientError extends Error {
  /** Asl (texnik) xato matni — faqat log uchun. */
  readonly raw: string;
  constructor(message: string, raw?: string) {
    super(message);
    this.name = 'GeminiClientError';
    this.raw = raw ?? message;
  }
}

export type GeminiContent = string | SourceImage;

export interface GenerationConfig {
  temperature?: number;
  response_mime_type?: string;
  max_output_tokens?: number;
}

export interface GeminiResult {
  text: string | undefined;
  usage: { promptTokenCount?: number; candidatesTokenCount?: number } | undefined;
  model: string;
}

@Injectable()
export class GeminiClientService {
  /** Oxirgi yakuniy xato (foydalanuvchiga ko'rsatiladigan matn). */
  lastFriendlyError: string | null = null;

  private readonly logger = new Logger('GeminiClient');


  private keys: string[] | null = null;
  private clients = new Map<number, GoogleGenAI>();
  /** Har kalit uchun "unblock vaqti" (ms) — 429 bo'lsa, shu vaqtgacha ishlatilmaydi. */
  private keyBlockedUntil = new Map<number, number>();
  /**
   * "kalit|model" juftligi uchun unblock vaqti (ms). Gemini kvotalari har model uchun alohida:
   * masalan Pro limitga urilsa (yoki bepul tarifda yopiq bo'lsa), shu kalit Flash'da ishlashda davom etadi.
   */
  private pairBlockedUntil = new Map<string, number>();
  private currentKeyIdx = 0;
  /** Har kalitning oxirgi bloklanish sababi — keyingi chaqiruvlarda xato matnida ko'rsatish uchun. */
  private keyBlockReason = new Map<number, string>();

  constructor(private readonly config: AppConfigService) {}

  /** Lazy init — Python `get_client()` singleton kabi (key yo'q bo'lsa xato). */
  private ensureKeys(): string[] {
    if (this.keys === null) {
      const keys = this.config.geminiKeysList;
      if (!keys.length) {
        this.lastFriendlyError = AI_ERRORS.noKey;
        throw new GeminiClientError(AI_ERRORS.noKey, 'Hech qanday Gemini API key topilmadi (.env GEMINI_API_KEY)');
      }
      this.keys = keys;
      this.logger.log(`GeminiClient: ${keys.length} ta key yuklandi`);
    }
    return this.keys;
  }

  private clientFor(idx: number): GoogleGenAI {
    let c = this.clients.get(idx);
    if (!c) {
      c = new GoogleGenAI({ apiKey: this.ensureKeys()[idx] });
      this.clients.set(idx, c);
    }
    return c;
  }

  private pairKey(idx: number, model: string): string {
    return `${idx}|${model}`;
  }

  /** Kalit umuman (401) va — model berilsa — shu model uchun (429) bloklanmaganmi. */
  private isKeyAvailable(idx: number, model?: string): boolean {
    const now = Date.now();
    if (now < (this.keyBlockedUntil.get(idx) ?? 0)) return false;
    if (model && now < (this.pairBlockedUntil.get(this.pairKey(idx, model)) ?? 0)) return false;
    return true;
  }

  /** Shu model uchun eng erta bo'shaydigan vaqt (ms). */
  private soonestUnblock(model: string): number {
    const n = this.ensureKeys().length;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      const t = Math.max(this.keyBlockedUntil.get(i) ?? 0, this.pairBlockedUntil.get(this.pairKey(i, model)) ?? 0);
      best = Math.min(best, t);
    }
    return best === Infinity ? 0 : best;
  }

  private nextAvailableKeyIdx(after = -1, model?: string): number | null {
    const n = this.ensureKeys().length;
    for (let offset = 1; offset <= n; offset++) {
      const idx = (((after + offset) % n) + n) % n;
      if (this.isKeyAvailable(idx, model)) return idx;
    }
    return null;
  }

  /** Xato matnidan 'Please retry in X seconds' ni olish (sekund). */
  private extractRetryAfter(errMsg: string): number {
    const m = /retry[_ ]?(?:in|after|delay)[: ]+(\d+(?:\.\d+)?)/i.exec(errMsg);
    if (m) return Math.floor(parseFloat(m[1])) + 1; // 1 sek bufer
    return 60;
  }

  private errString(err: unknown): string {
    const e = err as { status?: number; name?: string; message?: string };
    const status = typeof e?.status === 'number' ? `${e.status} ` : '';
    return `${status}${e?.name ?? 'Error'}: ${e?.message ?? String(err)}`;
  }

  private isRateLimitError(s: string): boolean {
    const l = s.toLowerCase();
    return (
      s.includes('429') ||
      s.includes('ResourceExhausted') ||
      s.includes('RESOURCE_EXHAUSTED') ||
      l.includes('quota') ||
      l.includes('rate limit')
    );
  }

  /** 401 — kalit yaroqsiz (noto'g'ri format yoki bekor qilingan). */
  private isAuthError(s: string): boolean {
    return (
      s.includes('401') ||
      s.toLowerCase().includes('invalid authentication') ||
      s.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED') ||
      s.includes('API_KEY_INVALID') ||
      s.includes('Unauthenticated') ||
      s.includes('UNAUTHENTICATED')
    );
  }

  private isModelNotFound(s: string): boolean {
    const l = s.toLowerCase();
    return (
      l.includes('404') &&
      (l.includes('not found') ||
        l.includes('no longer available') ||
        l.includes('not supported') ||
        l.includes('is not available') ||
        l.includes('deprecated'))
    );
  }

  /** 503/504 — Gemini serveri band ("high demand") yoki timeout. Boshqa modelga o'tamiz. */
  private isOverloadError(s: string): boolean {
    const l = s.toLowerCase();
    return (
      l.includes('503') ||
      l.includes('504') ||
      l.includes('high demand') ||
      l.includes('overloaded') ||
      l.includes('service unavailable') ||
      l.includes('serviceunavailable') ||
      l.includes('unavailable') ||
      l.includes('deadline') ||
      l.includes('timeout') ||
      l.includes('aborted') ||
      l.includes('aborterror') ||
      (l.includes('internal') && l.includes('500'))
    );
  }

  private toParts(contents: GeminiContent[]): Part[] {
    return contents.map((c) =>
      typeof c === 'string'
        ? { text: c }
        : { inlineData: { mimeType: c.mimeType, data: c.data.toString('base64') } },
    );
  }

  // ====================================================================
  // ASOSIY: generateContent with full rotation
  // ====================================================================

  /**
   * Bitta API call — agar 429 bo'lsa, kalit/model o'zgartirib QAYTADAN urinadi.
   * Foydalanuvchi natija oladi (yoki barcha urinishlar fail bo'ladi).
   */
  async generateContent(
    contents: GeminiContent[],
    generationConfig: GenerationConfig = {},
    models?: string[],
  ): Promise<GeminiResult> {
    const keys = this.ensureKeys();
    const modelsToTry = [...(models ?? [this.config.geminiModel])];
    for (const m of [this.config.geminiModel, ...this.config.geminiFallbackModels]) {
      if (!modelsToTry.includes(m)) modelsToTry.push(m);
    }

    const parts = this.toParts(contents);
    let lastError: string | null = null;
    let totalAttempts = 0;
    const maxTotal = keys.length * modelsToTry.length;

    outer: for (const modelName of modelsToTry) {
      // Har model uchun barcha keylarni sinashga harakat
      for (let iter = 0; iter < keys.length; iter++) {
        // Mavjud key topish
        if (!this.isKeyAvailable(this.currentKeyIdx, modelName)) {
          const nxt = this.nextAvailableKeyIdx(this.currentKeyIdx, modelName);
          if (nxt === null) {
            // Shu model uchun barcha keylar bloklangan — qisqa bo'lsa kutamiz, aks holda keyingi model
            const soonest = this.soonestUnblock(modelName);
            const waitSec = Math.max(0, (soonest - Date.now()) / 1000);
            if (waitSec <= MAX_BLOCKED_WAIT_SECONDS) {
              this.logger.log(`Hamma keylar bloklangan, ${Math.floor(waitSec) + 1}s kutilmoqda...`);
              await sleep((waitSec + 0.5) * 1000);
              continue;
            }
            this.logger.warn(`Hamma keylar bloklangan (${Math.floor(waitSec)}s kerak), keyingi modelga`);
            break;
          }
          this.currentKeyIdx = nxt;
        }

        const keyIdx = this.currentKeyIdx;
        totalAttempts += 1;

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.config.geminiTimeoutSeconds * 1000);
        try {
          const response = await this.clientFor(keyIdx).models.generateContent({
            model: modelName,
            contents: [{ role: 'user', parts }],
            config: {
              temperature: generationConfig.temperature,
              responseMimeType: generationConfig.response_mime_type,
              maxOutputTokens: generationConfig.max_output_tokens,
              abortSignal: controller.signal,
            },
          });
          this.logger.log(`✅ Gemini OK: model=${modelName} key=#${keyIdx + 1} attempt=${totalAttempts}`);
          return { text: response.text, usage: response.usageMetadata, model: modelName };
        } catch (e) {
          const errMsg = this.errString(e);
          lastError = errMsg;

          if (this.isRateLimitError(errMsg)) {
            // "limit: 0" — model bu tarifda umuman ochiq emas (masalan Pro bepul tarifda) → 1 soat
            const retryAfter = /limit:\s*0\b/.test(errMsg) ? 3600 : this.extractRetryAfter(errMsg);
            this.pairBlockedUntil.set(this.pairKey(keyIdx, modelName), Date.now() + retryAfter * 1000);
            this.keyBlockReason.set(keyIdx, errMsg);
            this.logger.warn(`⚠️ 429 key #${keyIdx + 1} (${modelName}): ${retryAfter}s cooldown → keyingi key/model`);
            const nxt = this.nextAvailableKeyIdx(keyIdx, modelName);
            if (nxt === null) break;
            this.currentKeyIdx = nxt;
            continue;
          } else if (this.isAuthError(errMsg)) {
            // Kalit yaroqsiz — uzoq vaqtga bloklash (sessiya davomida)
            this.keyBlockedUntil.set(keyIdx, Date.now() + 24 * 3600 * 1000);
            this.keyBlockReason.set(keyIdx, errMsg);
            this.logger.warn(`🔐 401 key #${keyIdx + 1} (${modelName}): kalit yaroqsiz → keyingi key`);
            const nxt = this.nextAvailableKeyIdx(keyIdx, modelName);
            if (nxt === null) break;
            this.currentKeyIdx = nxt;
            continue;
          } else if (this.isModelNotFound(errMsg)) {
            this.logger.warn(`Model ${modelName} mavjud emas — keyingi modelga`);
            break;
          } else if (this.isOverloadError(errMsg)) {
            // 503/timeout — server band. Kalit aybdor emas, keyingi modelga o'tamiz.
            this.logger.warn(`⏳ 503/timeout (${modelName} key #${keyIdx + 1}): server band → keyingi model`);
            await sleep(1000);
            break;
          } else {
            this.logger.error(`Gemini xato (model=${modelName} key=#${keyIdx + 1}): ${errMsg.slice(0, 200)}`);
            this.lastFriendlyError = friendlyAiError(errMsg);
            throw new GeminiClientError(this.lastFriendlyError, `Gemini xato: ${errMsg.slice(0, 300)}`);
          }
        } finally {
          clearTimeout(timer);
        }
      }
      if (totalAttempts >= maxTotal) break outer;
    }

    // Hech urinish bo'lmagan bo'lsa (hamma kalit oldindan bloklangan) — bloklanish sababini ko'rsatamiz
    const reason = lastError ?? [...this.keyBlockReason.values()].pop() ?? null;
    const raw =
      `Barcha ${keys.length} key va ${modelsToTry.length} model fail bo'ldi. ` +
      `Oxirgi xato: ${reason ? reason.slice(0, 300) : 'unknown'}`;
    this.logger.warn(raw);
    this.lastFriendlyError = friendlyAiError(reason);
    throw new GeminiClientError(this.lastFriendlyError, raw);
  }

  // ====================================================================
  // Holat — debug/monitoring uchun
  // ====================================================================

  status(): Record<string, unknown> {
    const keys = this.ensureKeys();
    const now = Date.now();
    return {
      keys_count: keys.length,
      current_key_idx: this.currentKeyIdx,
      blocked_keys: [...this.keyBlockedUntil.entries()]
        .filter(([, until]) => until > now)
        .map(([idx, until]) => ({ idx, blocked_for_seconds: Math.floor((until - now) / 1000) })),
      blocked_models: [...this.pairBlockedUntil.entries()]
        .filter(([, until]) => until > now)
        .map(([pair, until]) => {
          const [idx, model] = pair.split('|');
          return { idx: Number(idx), model, blocked_for_seconds: Math.floor((until - now) / 1000) };
        }),
      model: this.config.geminiModel,
      fallback_models: this.config.geminiFallbackModels,
      timeout_seconds: this.config.geminiTimeoutSeconds,
      available_keys_count: keys.filter((_, i) => this.isKeyAvailable(i)).length,
    };
  }
}
