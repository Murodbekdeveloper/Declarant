import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Ilova sozlamalari (.env dan) — Python `app/config.py` (pydantic Settings) ekvivalenti.
 * Har bir qiymatning default'i Python versiyasi bilan bir xil.
 */
@Injectable()
export class AppConfigService {
  constructor(private readonly config: ConfigService) {}

  private str(key: string, def = ''): string {
    const v = this.config.get<string>(key);
    return v === undefined || v === null ? def : String(v);
  }

  private int(key: string, def: number): number {
    const raw = this.config.get<string>(key);
    if (raw === undefined || raw === null || raw === '') return def;
    const n = parseInt(String(raw), 10);
    return Number.isFinite(n) ? n : def;
  }

  private bool(key: string, def: boolean): boolean {
    const raw = this.config.get<string>(key);
    if (raw === undefined || raw === null || raw === '') return def;
    return ['1', 'true', 'yes', 'on'].includes(String(raw).trim().toLowerCase());
  }

  // ===== Gemini =====
  get geminiApiKey(): string {
    return this.str('GEMINI_API_KEY');
  }
  get geminiApiKeysBackup(): string {
    return this.str('GEMINI_API_KEYS_BACKUP');
  }
  get geminiModel(): string {
    return this.str('GEMINI_MODEL', 'gemini-3.1-pro-preview') || 'gemini-3.1-pro-preview';
  }
  /** Asosiy model ishlamasa (limit/band/yo'q), tartib bilan sinaladigan zaxira modellar (vergul bilan). */
  get geminiFallbackModels(): string[] {
    const raw = this.str('GEMINI_FALLBACK_MODELS', 'gemini-3.5-flash,gemini-3.5-flash-lite');
    return raw.split(',').map((m) => m.trim()).filter(Boolean);
  }
  /** Bitta Gemini so'rovi uchun maksimal kutish (sekund). Pro modellar sekinroq — 180s. */
  get geminiTimeoutSeconds(): number {
    const n = Number(this.str('GEMINI_TIMEOUT_SECONDS', '180'));
    return Number.isFinite(n) && n > 0 ? n : 180;
  }

  /** Barcha keylar (asosiy + zaxira) — tartibida, takrorlarsiz. */
  get geminiKeysList(): string[] {
    const keys: string[] = [];
    if (this.geminiApiKey) keys.push(this.geminiApiKey.trim());
    for (const raw of (this.geminiApiKeysBackup || '').split(',')) {
      const k = raw.trim();
      if (k && !keys.includes(k)) keys.push(k);
    }
    return keys;
  }

  // ===== Telegram =====
  get telegramBotToken(): string {
    return this.str('TELEGRAM_BOT_TOKEN');
  }
  get telegramChatId(): string {
    return this.str('TELEGRAM_CHAT_ID');
  }
  /** Tasdiqlovchi nomi (interfeysda ko'rsatiladi), masalan "@unbrackX". */
  get telegramApproverName(): string {
    return this.str('TELEGRAM_APPROVER_NAME', '@unbrackX');
  }

  // ===== DB =====
  get databaseUrl(): string {
    return this.str('DATABASE_URL');
  }

  // ===== App =====
  get appHost(): string {
    return this.str('APP_HOST', '0.0.0.0') || '0.0.0.0';
  }
  get appPort(): number {
    return this.int('APP_PORT', 8765);
  }
  get appDebug(): boolean {
    return this.bool('APP_DEBUG', true);
  }
  get uploadDir(): string {
    return this.str('UPLOAD_DIR', './uploads') || './uploads';
  }
  get maxFileSizeMb(): number {
    return this.int('MAX_FILE_SIZE_MB', 20);
  }

  // ===== PDF =====
  get maxPdfPages(): number {
    return this.int('MAX_PDF_PAGES', 10);
  }
  get pdfRenderDpi(): number {
    return this.int('PDF_RENDER_DPI', 200);
  }

  // ===== CORS =====
  get corsOriginsList(): string[] {
    return this.str('CORS_ORIGINS', 'http://localhost:3000,http://localhost:5173')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
  }
}
