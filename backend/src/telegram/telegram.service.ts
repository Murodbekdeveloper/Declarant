/**
 * Telegram tasdiqlash xizmati (Python `telegram_service.py`).
 *
 * Oqim:
 *   1. sendConfirmation(formFields, goods) — barcha deklaratsiya ma'lumotlari yozilgan
 *      xabarni tasdiqlovchiga yuboradi, ostida ✅ Tasdiqlayman / ❌ Rad etaman tugmalari.
 *   2. BITTA fon-poller getUpdates orqali callback'larni kuzatadi (yagona consumer).
 *      Tugma bosilganda qaror saqlanadi, xabar yangilanadi.
 *   3. getStatus(token) — frontend qarorni so'rab turadi: pending|confirmed|rejected|unknown.
 *
 * Ishonchlilik:
 *   - Xabar yuborishdan OLDIN offset eski update'lardan o'tkaziladi.
 *   - Bir token uchun BIRINCHI qaror yakuniy (qayta bosish e'tiborsiz qoldiriladi).
 *   - callback'ga answerCallbackQuery beriladi (Telegram'da spinner qotmaydi).
 */
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { AppConfigService } from '../config/app-config.service';
import { sleep } from '../common/utils/async.util';
import { DeclarationsService } from '../declarations/declarations.service';

export type TelegramStatus = 'pending' | 'confirmed' | 'rejected' | 'unknown';

/** Asosiy maydonlar uchun o'zbekcha label (xabarda chiroyli ko'rinishi uchun) — tartib muhim. */
const LABELS: Record<string, string> = {
  transport_type: 'Transport turi',
  start_country: 'Yuk boshlangan davlat',
  end_country: 'Yuk tugaydigan davlat',
  declarant_type: 'Deklarant',
  'carrier.country': 'Tashuvchi davlati',
  'carrier.tax_id': 'Tashuvchi STIR',
  'carrier.name': 'Tashuvchi nomi',
  'transport.plate': 'Davlat raqami',
  'transport.country': "Ro'yxatdan o'tgan davlat",
  'transport.make_model': 'Modeli/markasi',
  'transport.vin': 'VIN',
  'transport.unladen_mass_kg': 'Yuksiz vazni (kg)',
  'transport.engine_power_hp': 'Dvigatel quvvati',
  'transport.year': 'Ishlab chiqarilgan yili',
  'transport.trailer_plate': 'Tirkama raqami',
  'driver.citizenship': 'Haydovchi fuqaroligi',
  'driver.jshshir': 'JShShIR',
  'driver.passport_number': 'Pasport',
  'driver.last_name': 'Familiya',
  'driver.first_name': 'Ism',
  'driver.phone': 'Telefon',
  'cargo_docs.smr_number': 'CMR raqami',
  'cargo_docs.smr_date': 'CMR sanasi',
  'cargo_docs.invoice_number': 'Invoice raqami',
  'cargo_docs.invoice_date': 'Invoice sanasi',
  'cargo_docs.delivery_terms': 'Yetkazib berish sharti',
  'cargo_docs.packages_count': "O'rinlar soni",
  'cargo_docs.weight_kg': 'Vazn (kg)',
  'cargo_docs.sender': "Jo'natuvchi",
  'cargo_docs.receiver': 'Qabul qiluvchi',
  'cargo_docs.delivery_place': 'Yetkazib berish joyi',
  'cargo_docs.dest_post': 'Manzil bojxona posti',
  'cargo_docs.warehouse': 'Bojxona ombori',
  customs_post_sender: "Jo'natuvchi bojxona posti",
  declaration_category: "Bo'lim",
  transport_with_cargo: 'Transport yuk bilan',
  transport_as_goods: 'Transport tovar sifatida',
  weight_gabarit_ok: "Vazn/gabarit me'yorda",
  'carrier.person_type': 'Tashuvchi shaxs turi',
  'carrier.phone': 'Tashuvchi telefoni',
  'carrier.email': 'Tashuvchi e-pochtasi',
  'transport.no_permit': 'Ruxsatnoma talab etilmaydi',
  'driver.address': 'Haydovchi manzili',
  'broker.person_type': 'Broker shaxs turi',
  'broker.country': 'Broker davlati',
  'broker.tax_id': 'Broker STIR',
  'broker.name': 'Broker nomi',
  'broker.license': 'Broker litsenziyasi',
  'broker.phone': 'Broker telefoni',
  'broker.email': 'Broker e-pochtasi',
  'guarantee.type': 'Kafolat turi',
  'guarantee.extra_number': "Kafolat qo'shimcha raqami",
  'guarantee.diplomatic': 'Diplomatik yuk',
};

/** Xabarga chiqarilmaydigan texnik kalitlar. */
const SKIP_KEYS = new Set(['goods', 'additional_docs']);

/** HTML uchun xavfsiz. */
const esc = (s: unknown): string =>
  pyStr(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Python `str()` ga yaqin ko'rinish (True/False/None, list/dict). */
function pyStr(v: unknown): string {
  if (v === null || v === undefined) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/** Python'dagi `v in (None, "", [], False)` tekshiruvi. */
const isBlank = (v: unknown): boolean =>
  v === null || v === undefined || v === '' || v === false || (Array.isArray(v) && v.length === 0);

/** Python truthiness (`x or "—"` uchun). */
const orDash = (v: unknown): string => {
  const falsy = v === null || v === undefined || v === '' || v === 0 || v === false ||
    (Array.isArray(v) && v.length === 0) ||
    (typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).length === 0);
  return falsy ? '—' : pyStr(v);
};

export function formatMessage(formFields: Record<string, any>, goods?: any[] | null): string {
  const lines: string[] = ['📋 <b>Yangi deklaratsiya — tasdiqlash</b>', ''];

  const add = (key: string) => {
    const v = formFields[key];
    if (isBlank(v)) return;
    lines.push(`• <b>${esc(LABELS[key] ?? key)}:</b> ${esc(v)}`);
  };

  // Tartib bo'yicha asosiy maydonlar
  for (const k of Object.keys(LABELS)) add(k);

  // Labelda yo'q, lekin to'ldirilgan boshqa maydonlar
  for (const [k, v] of Object.entries(formFields)) {
    if (k in LABELS || SKIP_KEYS.has(k) || isBlank(v)) continue;
    lines.push(`• <b>${esc(k)}:</b> ${esc(v)}`);
  }

  // Qo'shimcha hujjatlar
  const docs = Array.isArray(formFields.additional_docs) ? formFields.additional_docs : [];
  if (docs.length) {
    lines.push('');
    lines.push(`📎 <b>Qo'shimcha hujjatlar (${docs.length} ta):</b>`);
    docs.slice(0, 20).forEach((d: any, idx: number) => {
      if (typeof d !== 'object' || d === null) return;
      const parts = [orDash(d.type_label ?? d.type), orDash(d.number), orDash(d.date)];
      if (d.file_name) parts.push(`📄 ${d.file_name}`);
      lines.push(`  ${idx + 1}) ${esc(parts.join(' | '))}`);
    });
  }

  // Tovarlar
  const g = goods && goods.length ? goods : formFields.goods || [];
  if (Array.isArray(g) && g.length) {
    lines.push('');
    lines.push(`📦 <b>Tovarlar (${g.length} ta):</b>`);
    g.slice(0, 20).forEach((item, idx) => {
      if (typeof item !== 'object' || item === null || Array.isArray(item)) return;
      const name = esc(orDash(item.name));
      const hs = esc(orDash(item.hs_code));
      const qty = esc(orDash(item.quantity));
      lines.push(`  ${idx + 1}) ${name} | HS: ${hs} | miqdor: ${qty}`);
    });
  }

  lines.push('');
  lines.push("👇 Ushbu ma'lumotlarni tasdiqlaysizmi?");
  return lines.join('\n');
}

@Injectable()
export class TelegramService implements OnModuleDestroy {
  private readonly logger = new Logger('Telegram');

  private readonly decisions = new Map<string, 'confirmed' | 'rejected'>();
  private readonly pending = new Map<string, number>(); // token -> message_id
  private offset: number | null = null;
  private pollerRunning = false;
  private stopped = false;
  private initLock: Promise<void> | null = null;

  constructor(
    private readonly config: AppConfigService,
    private readonly declarations: DeclarationsService,
  ) {}

  onModuleDestroy(): void {
    this.stopped = true;
  }

  /** Telegram API ga so'rov. */
  private async call(method: string, payload: Record<string, unknown>, timeoutSec = 30): Promise<any> {
    const url = `https://api.telegram.org/bot${this.config.telegramBotToken}/${method}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutSec * 1000),
    });
    const data = await res.json();
    if (!data?.ok) this.logger.warn(`Telegram ${method} xato: ${JSON.stringify(data)}`);
    return data;
  }

  // ---------------------------------------------------------------- poller

  /** Poller ishga tushishidan oldin eski update'larni o'tkazib yuborish. */
  private async initOffsetOnce(): Promise<void> {
    if (this.offset !== null) return;
    try {
      const data = await this.call('getUpdates', { timeout: 0, offset: -1 }, 10);
      const results: any[] = data?.result ?? [];
      this.offset = results.length ? results[results.length - 1].update_id + 1 : 0;
      this.logger.log(`Telegram poller offset boshlandi: ${this.offset}`);
    } catch (e) {
      this.logger.warn(`Telegram offset init xato: ${(e as Error).message}`);
      this.offset = 0;
    }
  }

  /** Yagona consumer — getUpdates long-poll, callback'larni qarorlarga aylantiradi. */
  private async pollLoop(): Promise<void> {
    this.logger.log('Telegram poller ishga tushdi');
    while (!this.stopped) {
      try {
        const data = await this.call(
          'getUpdates',
          { timeout: 25, offset: this.offset, allowed_updates: ['callback_query'] },
          35,
        );
        for (const upd of (data?.result ?? []) as any[]) {
          this.offset = upd.update_id + 1;
          const cq = upd.callback_query;
          if (!cq) continue;
          const cbData: string = cq.data ?? '';
          const cbId: string = cq.id;
          const msg = cq.message ?? {};
          const chatId = msg.chat?.id;
          const msgId = msg.message_id;

          let decision: 'confirmed' | 'rejected' | null = null;
          let token: string | null = null;
          if (cbData.startsWith('confirm:')) {
            decision = 'confirmed';
            token = cbData.slice('confirm:'.length);
          } else if (cbData.startsWith('reject:')) {
            decision = 'rejected';
            token = cbData.slice('reject:'.length);
          }
          if (!token || !decision) continue;

          // BIRINCHI qaror yakuniy
          const already = this.decisions.has(token);
          if (!already) {
            this.decisions.set(token, decision);
            this.pending.delete(token);
            // Bazadagi deklaratsiya holatini ham yangilaymiz
            await this.declarations.setDecision(token, decision).catch((e) =>
              this.logger.warn(`Deklaratsiya holatini saqlab bo'lmadi: ${(e as Error).message}`),
            );
          }

          const final = this.decisions.get(token) ?? decision;
          const ackText = final === 'confirmed' ? '✅ Tasdiqlandi' : '❌ Rad etildi';

          // Spinnerni to'xtatish
          await this.call('answerCallbackQuery', { callback_query_id: cbId, text: ackText }, 10);
          // Xabarni yangilash + tugmalarni olib tashlash
          if (chatId && msgId && !already) {
            const newText = `${msg.text || 'Deklaratsiya'}\n\n— <b>${ackText}</b>`;
            await this.call(
              'editMessageText',
              { chat_id: chatId, message_id: msgId, text: newText, parse_mode: 'HTML' },
              10,
            );
          }
          this.logger.log(`Telegram qaror: token=${token} → ${final}`);
        }
      } catch (e) {
        this.logger.warn(`Telegram poll xato: ${(e as Error).message}`);
        await sleep(3000);
      }
    }
    this.pollerRunning = false;
  }

  private async ensurePoller(): Promise<void> {
    // asyncio.Lock ekvivalenti — bir vaqtda faqat bitta init
    while (this.initLock) await this.initLock;
    let release!: () => void;
    this.initLock = new Promise<void>((r) => (release = r));
    try {
      await this.initOffsetOnce();
      if (!this.pollerRunning) {
        this.pollerRunning = true;
        void this.pollLoop();
      }
    } finally {
      this.initLock = null;
      release();
    }
  }

  // ---------------------------------------------------------------- public API

  /** Xabarni yuboradi, token qaytaradi. Tasdiq fon-poller orqali keladi. */
  async sendConfirmation(
    formFields: Record<string, any>,
    goods?: any[] | null,
    declarationId?: string | null,
  ): Promise<{ token: string; declaration_id: string; declaration_number: string }> {
    if (!this.config.telegramBotToken || !this.config.telegramChatId) {
      throw new Error('Telegram bot token/chat_id sozlanmagan');
    }
    // Qoralama allaqachon yuborilgan bo'lsa — Telegram'ga xabar ketmasin
    if (declarationId) await this.declarations.assertSubmittable(declarationId);

    // Avval poller + offset tayyor bo'lsin (callback yo'qolmasligi uchun)
    await this.ensurePoller();

    const token = randomUUID().replace(/-/g, '');
    const text = formatMessage(formFields, goods);
    const keyboard = {
      inline_keyboard: [
        [
          { text: '✅ Tasdiqlayman', callback_data: `confirm:${token}` },
          { text: '❌ Rad etaman', callback_data: `reject:${token}` },
        ],
      ],
    };
    const data = await this.call(
      'sendMessage',
      { chat_id: this.config.telegramChatId, text, parse_mode: 'HTML', reply_markup: keyboard },
      30,
    );

    if (!data?.ok) {
      throw new Error(`Telegram xabar yuborilmadi: ${data?.description ?? JSON.stringify(data)}`);
    }

    this.pending.set(token, data.result.message_id);
    this.logger.log(`Telegram tasdiq xabari yuborildi: token=${token}`);

    // "Yuborilgan deklaratsiyalar" uchun bazaga saqlash
    const decl = await this.declarations.createFromConfirmation({
      token,
      messageId: data.result.message_id,
      formFields,
      goods: (goods && goods.length ? goods : formFields.goods) || [],
      declarationId,
    });
    return { token, declaration_id: decl.id, declaration_number: decl.number };
  }

  /** Interfeys uchun: Telegram sozlanganmi va tasdiqlovchi kim. */
  info(): { configured: boolean; approver: string } {
    return {
      configured: !!(this.config.telegramBotToken && this.config.telegramChatId),
      approver: this.config.telegramApproverName,
    };
  }

  /** pending | confirmed | rejected | unknown */
  async getStatus(token: string): Promise<TelegramStatus> {
    const d = this.decisions.get(token);
    if (d) return d;
    if (this.pending.has(token)) return 'pending';
    // Server qayta ishga tushgan bo'lsa ham holat bazadan olinadi
    const fromDb = await this.declarations.statusByToken(token).catch(() => null);
    if (fromDb === 'pending' && !this.pollerRunning) await this.ensurePoller().catch(() => undefined);
    return fromDb ?? 'unknown';
  }
}
