/**
 * Page-by-page natijalarni birlashtirish (Python `merger.py`).
 *
 * Qoidalar:
 *   - HEADER maydonlar: non-null'ni eng erta sahifadan ol
 *   - ARRAY maydonlar (items, packages, goods): barchadan birlashtir
 *   - `_meta`: page_count = real, flag'lar OR, languages — union
 *   - `additional_fields`: barchadan birlashtir (dict merge)
 *   - `raw_text`: sahifa separatori bilan ulash
 *   - `stamps_and_signatures`, `handwritten_notes`: barchadan birlashtir
 *   - Items uchun GLOBAL renumber (item_number 1..N)
 *   - Totals: validatsiya helper'lari
 */
import { DocumentType } from '@prisma/client';

type Dict = Record<string, any>;

// ===== Hujjat turi bo'yicha config =====

/** Array maydonlar (har sahifadan barchasi birlashtiriladi) */
export const ARRAY_FIELDS_BY_TYPE: Partial<Record<DocumentType, string[]>> = {
  [DocumentType.DEKLARATSIYA]: ['goods', 'attached_documents', 'stamps_and_signatures', 'handwritten_notes'],
  [DocumentType.INVOICE]: ['items', 'reference_numbers', 'stamps_and_signatures', 'handwritten_notes'],
  [DocumentType.PACKING_LIST]: ['packages', 'summary_by_product', 'stamps_and_signatures', 'handwritten_notes'],
  [DocumentType.CMR]: [
    'goods',
    'line_5_attached_documents',
    'line_17_successive_carriers',
    'stamps_and_signatures',
    'handwritten_notes',
  ],
  [DocumentType.GENERIC]: ['stamps_and_signatures', 'handwritten_notes'],
};

/** Item numbering maydoni (hujjat turi → ro'yxat nomi) */
export const ITEM_LIST_BY_TYPE: Partial<Record<DocumentType, string>> = {
  [DocumentType.DEKLARATSIYA]: 'goods',
  [DocumentType.INVOICE]: 'items',
  [DocumentType.PACKING_LIST]: 'packages',
  [DocumentType.CMR]: 'goods',
};

/** Item nomerlash maydoni (item ichida) */
export const NUMBER_FIELD_BY_TYPE: Partial<Record<DocumentType, string>> = {
  [DocumentType.DEKLARATSIYA]: 'item_number',
  [DocumentType.INVOICE]: 'item_number',
  [DocumentType.PACKING_LIST]: 'package_number',
  [DocumentType.CMR]: 'item_number',
};

// ===== Helpers =====

const isPlainObject = (v: unknown): v is Dict => typeof v === 'object' && v !== null && !Array.isArray(v);

export function isEmpty(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === 'string' && v.trim() === '') return true;
  if (Array.isArray(v) && v.length === 0) return true;
  if (isPlainObject(v) && Object.keys(v).length === 0) return true;
  return false;
}

/** Python truthiness (`if x:`) */
const truthy = (v: unknown): boolean => {
  if (v === null || v === undefined || v === false || v === 0 || v === '') return false;
  if (Array.isArray(v)) return v.length > 0;
  if (isPlainObject(v)) return Object.keys(v).length > 0;
  return true;
};

/** base'dagi qiymatlar ustuvor. base'da bo'sh bo'lsa — addition'dan ol. Nested dict uchun rekursiv. */
function deepMergePreferringFirst(base: Dict, addition: Dict): Dict {
  const out: Dict = { ...base };
  for (const [k, v] of Object.entries(addition)) {
    if (!(k in out) || isEmpty(out[k])) {
      out[k] = v;
    } else if (isPlainObject(out[k]) && isPlainObject(v)) {
      out[k] = deepMergePreferringFirst(out[k], v);
    }
  }
  return out;
}

/** _meta'ni birlashtirish. */
function mergeMeta(pagesMeta: Dict[]): Dict {
  if (!pagesMeta.length) return {};

  const languages = new Set<string>();
  const srcLangs = new Set<string>();
  let hasHandwritten = false;
  let hasStamp = false;
  const confidences: string[] = [];
  let isScanOrPhoto: any = null;
  const notesParts: string[] = [];

  for (const m of pagesMeta) {
    if (!isPlainObject(m)) continue;
    if (truthy(m.source_language)) srcLangs.add(m.source_language);
    for (const l of Array.isArray(m.detected_languages) ? m.detected_languages : []) languages.add(l);
    if (truthy(m.has_handwritten)) hasHandwritten = true;
    if (truthy(m.has_stamp)) hasStamp = true;
    if (truthy(m.confidence_overall)) confidences.push(m.confidence_overall);
    if (truthy(m.is_scan_or_photo) && isScanOrPhoto === null) isScanOrPhoto = m.is_scan_or_photo;
    if (truthy(m.notes)) notesParts.push(String(m.notes));
  }

  // Confidence: agar barchasi high → high; aks holda eng pasti
  let confidenceOverall: string | null;
  if (!confidences.length) confidenceOverall = null;
  else if (confidences.every((c) => c === 'high')) confidenceOverall = 'high';
  else if (confidences.some((c) => c === 'low')) confidenceOverall = 'low';
  else confidenceOverall = 'medium';

  return {
    source_language: srcLangs.size ? [...srcLangs][0] : null,
    detected_languages: [...languages].sort(),
    confidence_overall: confidenceOverall,
    page_count: pagesMeta.length,
    has_handwritten: hasHandwritten,
    has_stamp: hasStamp,
    is_scan_or_photo: isScanOrPhoto,
    notes: notesParts.length ? notesParts.join(' | ') : null,
  };
}

function mergeAdditionalFields(pages: Dict[]): Dict {
  const out: Dict = {};
  for (const p of pages) {
    const af = p?.additional_fields;
    if (isPlainObject(af)) {
      for (const [k, v] of Object.entries(af)) {
        if (!(k in out) || isEmpty(out[k])) out[k] = v;
      }
    }
  }
  return out;
}

/** Items'ni GLOBAL tartib bilan qayta nomerlash, asl raqamni saqlash. */
function renumberItems(items: any[], numberField: string): any[] {
  if (!items.length) return items;
  return items.map((item, idx) => {
    const i = idx + 1;
    if (isPlainObject(item)) {
      const it: Dict = { ...item };
      const original = it[numberField];
      if (original !== null && original !== undefined && original !== i) {
        it[`${numberField}_original`] = original;
      }
      it[numberField] = i;
      return it;
    }
    return item;
  });
}

// ===== Main merger =====

/**
 * Page-by-page natijalardan yagona hujjat JSON yasash.
 * pageResults: har element bir sahifaning AI javobi
 */
export function mergePages(pageResults: Dict[], docType: DocumentType): Dict {
  if (!pageResults.length) return {};

  if (pageResults.length === 1) {
    // 1 sahifa — faqat clean qilish
    const result: Dict = { ...pageResults[0] };
    if (isPlainObject(result._meta)) result._meta = { ...result._meta, page_count: 1 };
    return result;
  }

  const arrayFields = new Set(ARRAY_FIELDS_BY_TYPE[docType] ?? []);
  const itemListField = ITEM_LIST_BY_TYPE[docType];
  const numberField = NUMBER_FIELD_BY_TYPE[docType] ?? 'item_number';

  // 1. HEADER maydonlar — birinchi sahifadan boshlab to'ldirish
  const headers: Dict = {};
  for (const page of pageResults) {
    if (!isPlainObject(page)) continue;
    for (const [k, v] of Object.entries(page)) {
      if (arrayFields.has(k) || k === '_meta' || k === 'additional_fields' || k === 'raw_text') continue;
      if (!(k in headers) || isEmpty(headers[k])) {
        headers[k] = v;
      } else if (isPlainObject(headers[k]) && isPlainObject(v)) {
        // nested dict (masalan sender, buyer) — bo'sh maydonlarni to'ldirish
        headers[k] = deepMergePreferringFirst(headers[k], v);
      }
    }
  }

  // 2. ARRAY maydonlar — barchadan birlashtirish
  const arrays: Dict = {};
  for (const f of arrayFields) arrays[f] = [];
  for (const page of pageResults) {
    for (const f of arrayFields) {
      const v = page?.[f];
      if (Array.isArray(v)) arrays[f].push(...v);
    }
  }

  // 3. _meta merge
  const pagesMeta = pageResults.map((p) => p?._meta).filter(isPlainObject);
  const meta = mergeMeta(pagesMeta);

  // 4. additional_fields merge
  const additional = mergeAdditionalFields(pageResults);

  // 5. raw_text — sahifa separatori
  const rawParts: string[] = [];
  pageResults.forEach((page, idx) => {
    const text = page?.raw_text || '';
    if (text) rawParts.push(`━━━ PAGE ${idx + 1} ━━━\n${text}`);
  });
  const rawText = rawParts.join('\n\n');

  // 6. Build merged dict
  const merged: Dict = { _meta: meta, ...headers, ...arrays };
  merged.additional_fields = additional;
  merged.raw_text = rawText;

  // 7. Items'ni global renumber
  if (itemListField && itemListField in merged && Array.isArray(merged[itemListField])) {
    merged[itemListField] = renumberItems(merged[itemListField], numberField);
  }

  return merged;
}

// ===== Validatsiya helper'lari =====

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const round = (n: number, d: number): number => Math.round(n * 10 ** d) / 10 ** d;

/** Invoice items'dan total'ni tekshirish. Returns: {is_consistent, computed, stated, diff} */
export function validateInvoiceTotals(data: Dict): Dict {
  const items: any[] = data.items || [];
  if (!items.length) return { is_consistent: null, reason: "Items yo'q" };

  let computed = 0;
  for (const item of items) {
    if (isPlainObject(item) && isNum(item.total_price)) computed += item.total_price;
  }

  const stated = data.total_amount;
  if (!isNum(stated)) {
    return { is_consistent: null, computed: round(computed, 2), reason: "total_amount yo'q" };
  }

  const diff = Math.abs(computed - stated);
  return { is_consistent: diff < 0.01, computed: round(computed, 2), stated, diff: round(diff, 2) };
}

export function validatePackingTotals(data: Dict): Dict {
  const packages: any[] = data.packages || [];
  if (!packages.length) return { is_consistent: null, reason: "Packages yo'q" };

  let gross = 0;
  let net = 0;
  for (const p of packages) {
    if (!isPlainObject(p)) continue;
    gross += Number(p.gross_weight_kg || 0);
    net += Number(p.net_weight_kg || 0);
  }

  return {
    computed_gross_kg: round(gross, 3),
    computed_net_kg: round(net, 3),
    stated_gross_kg: data.total_gross_weight_kg ?? null,
    stated_net_kg: data.total_net_weight_kg ?? null,
  };
}
