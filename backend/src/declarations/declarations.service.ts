/**
 * Yuborilgan deklaratsiyalar — Telegram tasdiqiga yuborilgan har bir deklaratsiya shu yerda saqlanadi.
 * Undan olinadigan ko'rinishlar: TIF ishtirokchilari, Yuk operatsiyalari, E-kontrakt.
 */
import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Declaration, DeclarationStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

export const DECLARATION_CATEGORIES = ['avto', 'temir-yol', 'energiya', 'e-kommersiya'] as const;
export type DeclarationCategory = (typeof DECLARATION_CATEGORIES)[number];

type Dict = Record<string, any>;

/** Forma qiymatidan bo'sh bo'lmagan satr olish */
const str = (v: unknown): string | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s ? s : null;
};

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

/** Transport turi kodi → "Yuborilgan deklaratsiyalar" bo'limi. 50 = temir yo'l, qolganlari avto transport. */
export function categoryFromTransport(transportType: unknown): DeclarationCategory {
  return str(transportType) === '50' ? 'temir-yol' : 'avto';
}

/** Bo'lim: foydalanuvchi tanlagan bo'lsa — o'sha, aks holda transport turidan. */
export function resolveCategory(f: Dict): DeclarationCategory {
  const c = str(f.declaration_category);
  if (c && (DECLARATION_CATEGORIES as readonly string[]).includes(c)) return c as DeclarationCategory;
  return categoryFromTransport(f.transport_type);
}

/** Forma maydonlaridan qidiruv/ro'yxat ustunlari. */
function columnsFrom(f: Dict) {
  return {
    category: resolveCategory(f),
    transport_type: str(f.transport_type),
    sender: str(f['cargo_docs.sender']),
    receiver: str(f['cargo_docs.receiver']),
    carrier_name: str(f['carrier.name']),
    vehicle_plate: str(f['transport.plate']),
    invoice_number: str(f['cargo_docs.invoice_number']),
  };
}

/** Forma bo'shmi (hech bir maydon to'ldirilmagan va tovar yo'q). */
export function isEmptyForm(f: Dict | null | undefined, goods: unknown[] | null | undefined): boolean {
  const filled = Object.entries(f ?? {}).some(
    ([k, v]) => k !== 'declaration_category' && v !== null && v !== undefined && String(v).trim() !== '',
  );
  return !filled && !(goods && goods.length);
}

const NOT_DRAFT: Prisma.DeclarationWhereInput = { status: { not: DeclarationStatus.DRAFT } };

export interface ListDeclarationsParams {
  category?: string;
  status?: DeclarationStatus;
  search?: string;
  skip?: number;
  limit?: number;
}

@Injectable()
export class DeclarationsService {
  private readonly logger = new Logger('Declarations');

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /** AT + YYYYMMDD + kunlik tartib raqami (masalan AT202612190001) */
  private async nextNumber(): Promise<string> {
    const d = new Date();
    const day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const prefix = `AT${day}`;
    const last = await this.prisma.declaration.findFirst({
      where: { number: { startsWith: prefix } },
      orderBy: { number: 'desc' },
      select: { number: true },
    });
    const n = last ? parseInt(last.number.slice(prefix.length), 10) || 0 : 0;
    return `${prefix}${String(n + 1).padStart(4, '0')}`;
  }

  /** Raqam to'qnashuvi (bir vaqtda ikki so'rov) bo'lsa qayta urinib yaratish. */
  private async createWithNumber(data: Omit<Prisma.DeclarationCreateInput, 'number'>): Promise<Declaration> {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        return await this.prisma.declaration.create({ data: { ...data, number: await this.nextNumber() } });
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002' && attempt < 4) continue;
        throw e;
      }
    }
    throw new Error("Deklaratsiya raqamini yaratib bo'lmadi");
  }

  /** Yangi qoralama (raqam darhol beriladi). */
  async createDraft(formFields: Dict = {}, goods: any[] = []): Promise<Declaration> {
    return this.createWithNumber({
      ...columnsFrom(formFields),
      status: DeclarationStatus.DRAFT,
      form_fields: formFields as Prisma.InputJsonValue,
      goods: goods as Prisma.InputJsonValue,
    });
  }

  /** Qoralamani yangilash. Rad etilgan deklaratsiya tahrirlansa — yana qoralamaga aylanadi. */
  async updateDraft(id: string, formFields: Dict, goods: any[]): Promise<Declaration> {
    const d = await this.getById(id);
    if (d.status !== DeclarationStatus.DRAFT && d.status !== DeclarationStatus.REJECTED) {
      throw new ConflictException("Bu deklaratsiya yuborilgan — uni tahrirlab bo'lmaydi");
    }
    return this.prisma.declaration.update({
      where: { id },
      data: {
        ...columnsFrom(formFields),
        status: DeclarationStatus.DRAFT,
        telegram_token: null,
        telegram_message_id: null,
        decided_at: null,
        form_fields: formFields as Prisma.InputJsonValue,
        goods: goods as Prisma.InputJsonValue,
      },
    });
  }

  /** Yuborishdan oldin: mavjud qoralama tahrirlanadigan holatdami. */
  async assertSubmittable(id: string): Promise<void> {
    const d = await this.getById(id);
    if (d.status !== DeclarationStatus.DRAFT && d.status !== DeclarationStatus.REJECTED) {
      throw new ConflictException('Bu deklaratsiya allaqachon yuborilgan');
    }
  }

  /** Telegram'ga muvaffaqiyatli yuborilgandan keyin: qoralamani "tasdiq kutilmoqda"ga o'tkazish yoki yangisini yaratish. */
  async createFromConfirmation(params: {
    token: string;
    messageId?: number | null;
    formFields: Dict;
    goods: any[];
    declarationId?: string | null;
  }): Promise<Declaration> {
    const f = params.formFields ?? {};
    const data = {
      ...columnsFrom(f),
      status: DeclarationStatus.PENDING_CONFIRMATION,
      form_fields: f as Prisma.InputJsonValue,
      goods: (params.goods ?? []) as Prisma.InputJsonValue,
      telegram_token: params.token,
      telegram_message_id: params.messageId ?? null,
      decided_at: null,
    };
    if (params.declarationId) {
      return this.prisma.declaration.update({ where: { id: params.declarationId }, data });
    }
    return this.createWithNumber(data);
  }

  async setDecision(token: string, decision: 'confirmed' | 'rejected'): Promise<void> {
    const status = decision === 'confirmed' ? DeclarationStatus.CONFIRMED : DeclarationStatus.REJECTED;
    const res = await this.prisma.declaration.updateMany({
      where: { telegram_token: token, status: DeclarationStatus.PENDING_CONFIRMATION },
      data: { status, decided_at: new Date() },
    });
    if (res.count) this.logger.log(`Deklaratsiya holati: token=${token} → ${status}`);
  }

  async statusByToken(token: string): Promise<'pending' | 'confirmed' | 'rejected' | null> {
    const d = await this.prisma.declaration.findUnique({ where: { telegram_token: token }, select: { status: true } });
    if (!d) return null;
    if (d.status === DeclarationStatus.CONFIRMED) return 'confirmed';
    if (d.status === DeclarationStatus.REJECTED) return 'rejected';
    return 'pending';
  }

  private searchWhere(search?: string): Prisma.DeclarationWhereInput {
    const q = search?.trim();
    if (!q) return {};
    const c = { contains: q, mode: 'insensitive' as const };
    return {
      OR: [
        { number: c },
        { sender: c },
        { receiver: c },
        { carrier_name: c },
        { vehicle_plate: c },
        { invoice_number: c },
      ],
    };
  }

  async list(p: ListDeclarationsParams) {
    const where: Prisma.DeclarationWhereInput = {
      ...(p.category ? { category: p.category } : {}),
      ...(p.status ? { status: p.status } : NOT_DRAFT),
      ...this.searchWhere(p.search),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.declaration.findMany({
        where,
        orderBy: p.status === DeclarationStatus.DRAFT ? { updated_at: 'desc' } : { created_at: 'desc' },
        skip: p.skip ?? 0,
        take: Math.min(p.limit ?? 50, 200),
      }),
      this.prisma.declaration.count({ where }),
    ]);
    return { items, total };
  }

  /** Bo'lim/holat bo'yicha sonlar. `total` qoralamalarni hisobga olmaydi; `drafts` — barcha qoralamalar. */
  async stats() {
    const rows = await this.prisma.declaration.groupBy({ by: ['category', 'status'], _count: { _all: true } });
    const empty = () => ({ total: 0, DRAFT: 0, PENDING_CONFIRMATION: 0, CONFIRMED: 0, REJECTED: 0 });
    const out: Record<string, any> = {};
    for (const c of DECLARATION_CATEGORIES) out[c] = empty();
    let drafts = 0;
    for (const r of rows) {
      out[r.category] ??= empty();
      out[r.category][r.status] += r._count._all;
      if (r.status === DeclarationStatus.DRAFT) drafts += r._count._all;
      else out[r.category].total += r._count._all;
    }
    out.drafts = drafts;
    return out;
  }

  async getById(id: string): Promise<Declaration> {
    const d = await this.prisma.declaration.findUnique({ where: { id } });
    if (!d) throw new NotFoundException('Deklaratsiya topilmadi');
    return d;
  }

  /** Deklaratsiya + biriktirilgan fayllar ro'yxati. */
  async getWithAttachments(id: string) {
    const d = await this.prisma.declaration.findUnique({
      where: { id },
      include: {
        attachments: {
          select: { id: true, original_name: true, size_bytes: true, mime_type: true, created_at: true },
          orderBy: { created_at: 'asc' },
        },
      },
    });
    if (!d) throw new NotFoundException('Deklaratsiya topilmadi');
    return d;
  }

  async delete(id: string): Promise<void> {
    await this.getById(id);
    const files = await this.prisma.attachment.findMany({ where: { declaration_id: id }, select: { file_path: true } });
    await this.prisma.declaration.delete({ where: { id } });
    await this.storage.deleteFiles(files.map((f) => f.file_path)).catch(() => 0);
  }

  private async all(): Promise<Declaration[]> {
    return this.prisma.declaration.findMany({ where: NOT_DRAFT, orderBy: { created_at: 'desc' }, take: 5000 });
  }

  /**
   * TIF (tashqi iqtisodiy faoliyat) ishtirokchilari — deklaratsiyalardagi jo'natuvchi, qabul qiluvchi,
   * tashuvchi va brokerlar. Nom + rol bo'yicha guruhlanadi.
   */
  async participants(search?: string) {
    type P = {
      name: string;
      role: 'sender' | 'receiver' | 'carrier' | 'broker';
      tax_id: string | null;
      country: string | null;
      person_type: string | null;
      phone: string | null;
      declarations_count: number;
      last_declaration_at: Date;
      last_declaration_number: string;
    };
    const map = new Map<string, P>();
    const add = (d: Declaration, role: P['role'], name: string | null, extra: Partial<P> = {}) => {
      if (!name) return;
      const key = `${role}::${name.toLowerCase()}`;
      const ex = map.get(key);
      if (ex) {
        ex.declarations_count += 1;
        ex.tax_id ??= extra.tax_id ?? null;
        ex.country ??= extra.country ?? null;
        ex.person_type ??= extra.person_type ?? null;
        ex.phone ??= extra.phone ?? null;
        return;
      }
      map.set(key, {
        name,
        role,
        tax_id: extra.tax_id ?? null,
        country: extra.country ?? null,
        person_type: extra.person_type ?? null,
        phone: extra.phone ?? null,
        declarations_count: 1,
        last_declaration_at: d.created_at,
        last_declaration_number: d.number,
      });
    };
    for (const d of await this.all()) {
      const f = (d.form_fields ?? {}) as Dict;
      add(d, 'sender', str(f['cargo_docs.sender']), { country: str(f.start_country) });
      add(d, 'receiver', str(f['cargo_docs.receiver']), { country: str(f.end_country) });
      add(d, 'carrier', str(f['carrier.name']), {
        tax_id: str(f['carrier.tax_id']),
        country: str(f['carrier.country']),
        person_type: str(f['carrier.person_type']),
        phone: str(f['carrier.phone']),
      });
      add(d, 'broker', str(f['broker.name']), {
        tax_id: str(f['broker.tax_id']),
        country: str(f['broker.country']),
        person_type: str(f['broker.person_type']),
        phone: str(f['broker.phone']),
      });
    }
    let items = [...map.values()];
    const q = search?.trim().toLowerCase();
    if (q) items = items.filter((p) => [p.name, p.tax_id].some((v) => v?.toLowerCase().includes(q)));
    items.sort((a, b) => b.declarations_count - a.declarations_count || a.name.localeCompare(b.name));
    return { items, total: items.length };
  }

  /** Yuk operatsiyalari — har deklaratsiyadagi yuk (CMR, joylar, vazn, transport, yo'nalish). */
  async cargoOperations(search?: string) {
    const items = (await this.all()).map((d) => {
      const f = (d.form_fields ?? {}) as Dict;
      const goods = Array.isArray(d.goods) ? (d.goods as Dict[]) : [];
      const goodsWeight = goods.reduce((s, g) => s + (num(g.gross_weight) ?? 0), 0);
      return {
        declaration_id: d.id,
        declaration_number: d.number,
        category: d.category,
        status: d.status,
        created_at: d.created_at,
        smr_number: str(f['cargo_docs.smr_number']),
        smr_date: str(f['cargo_docs.smr_date']),
        start_country: str(f.start_country),
        end_country: str(f.end_country),
        vehicle_plate: d.vehicle_plate,
        trailer_plate: str(f['transport.trailer_plate']),
        packages_count: num(f['cargo_docs.packages_count']),
        weight_kg: num(f['cargo_docs.weight_kg']) ?? (goodsWeight || null),
        goods_count: goods.length,
        sender: d.sender,
        receiver: d.receiver,
      };
    });
    const q = search?.trim().toLowerCase();
    const filtered = q
      ? items.filter((i) =>
          [i.declaration_number, i.smr_number, i.vehicle_plate, i.sender, i.receiver].some((v) =>
            v?.toLowerCase().includes(q),
          ),
        )
      : items;
    return { items: filtered, total: filtered.length };
  }

  /** E-kontrakt — deklaratsiyalardagi invoys/savdo shartnomasi ma'lumotlari va tovarlar qiymati. */
  async contracts(search?: string) {
    const items = (await this.all()).map((d) => {
      const f = (d.form_fields ?? {}) as Dict;
      const goods = Array.isArray(d.goods) ? (d.goods as Dict[]) : [];
      const total = goods.reduce((s, g) => s + (num(g.invoice_value) ?? 0), 0);
      const currencies = [...new Set(goods.map((g) => str(g.currency)).filter(Boolean))];
      return {
        declaration_id: d.id,
        declaration_number: d.number,
        status: d.status,
        created_at: d.created_at,
        invoice_number: d.invoice_number,
        invoice_date: str(f['cargo_docs.invoice_date']),
        delivery_terms: str(f['cargo_docs.delivery_terms']),
        delivery_place: str(f['cargo_docs.delivery_place']),
        seller: d.sender,
        buyer: d.receiver,
        seller_country: str(f.start_country),
        buyer_country: str(f.end_country),
        goods_count: goods.length,
        total_value: total || null,
        currency: currencies.length === 1 ? currencies[0] : currencies.length ? currencies.join(',') : null,
      };
    });
    const q = search?.trim().toLowerCase();
    const filtered = q
      ? items.filter((i) =>
          [i.declaration_number, i.invoice_number, i.seller, i.buyer].some((v) => v?.toLowerCase().includes(q)),
        )
      : items;
    return { items: filtered, total: filtered.length };
  }
}
