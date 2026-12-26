/**
 * Deklaratsiya wizard'idagi tanlov ro'yxatlari.
 * Qiymatlar backend schema (backend/src/forms/form-schemas.data.ts) bilan mos bo'lishi kerak —
 * AI to'ldirgan qiymat shu ro'yxatlardan birortasiga to'g'ri kelsagina Select'da ko'rinadi.
 */
import { PRIORITY_COUNTRIES } from "@/lib/countries";

export const PERSON_COUNTRIES = PRIORITY_COUNTRIES;

export const COUNTRIES_ORIGIN = PRIORITY_COUNTRIES.map((c) => ({ value: c.value, label: c.name, flag: c.flag }));

export const PERSON_TYPES = [
  { value: "yuridik", label: "Yuridik shaxs" },
  { value: "jismoniy", label: "Jismoniy shaxs" },
];

export const DECLARANT_TYPES = [
  { value: "tashuvchi", label: "Tashuvchi" },
  { value: "xaydovchi", label: "Haydovchi" },
  { value: "broker", label: "Broker" },
];

/** "Yuborilgan deklaratsiyalar" bo'limlari (bo'sh qoldirilsa — transport turidan aniqlanadi). */
export const DECLARATION_CATEGORIES = [
  { value: "avto", label: "Avto transport" },
  { value: "temir-yol", label: "Temir yo‘l transporti" },
  { value: "energiya", label: "Energiya resurslari" },
  { value: "e-kommersiya", label: "E-Kommersiya" },
];

export const KAFOLAT_TYPES = [
  { value: "1", label: "Bank kafolati" },
  { value: "2", label: "Sug‘urta polisi" },
  { value: "3", label: "Pul garovi" },
  { value: "4", label: "Kafolatsiz (TIR Carnet)" },
];

export const DOC_TYPES = [
  { value: "smr", label: "CMR — Xalqaro yuk xati" },
  { value: "invoice", label: "Invoys (hisob-faktura)" },
  { value: "packing", label: "Qadoqlash varaqasi" },
  { value: "contract", label: "Shartnoma" },
  { value: "certificate", label: "Sertifikat" },
  { value: "origin", label: "Kelib chiqish sertifikati" },
  { value: "other", label: "Boshqa hujjat" },
];

export const CURRENCIES = [
  { value: "840", label: "USD" },
  { value: "978", label: "EUR" },
  { value: "860", label: "UZS" },
  { value: "156", label: "CNY" },
  { value: "643", label: "RUB" },
  { value: "398", label: "KZT" },
  { value: "417", label: "KGS" },
  { value: "949", label: "TRY" },
  { value: "826", label: "GBP" },
  { value: "392", label: "JPY" },
  { value: "410", label: "KRW" },
  { value: "784", label: "AED" },
  { value: "756", label: "CHF" },
];

export const UNITS = [
  { value: "796", label: "dona" },
  { value: "166", label: "kg" },
  { value: "006", label: "m" },
  { value: "112", label: "litr" },
  { value: "168", label: "tonna" },
  { value: "055", label: "m²" },
  { value: "113", label: "m³" },
  { value: "715", label: "juft" },
  { value: "778", label: "qadoq" },
  { value: "839", label: "komplekt" },
];

/* ===== Step 3 (Yuk) ===== */
export const DELIVERY_TERMS = [
  { value: "EXW", label: "EXW - Korxonadan" },
  { value: "FCA", label: "FCA - Tashuvchiga topshirish" },
  { value: "FAS", label: "FAS - Kema bortiga qadar" },
  { value: "FOB", label: "FOB - Bortga yetkazib berish" },
  { value: "CFR", label: "CFR - Qiymat va navlon" },
  { value: "CIF", label: "CIF - Qiymat, sug‘urta va navlon" },
  { value: "CPT", label: "CPT - Tashish ... gacha to‘langan" },
  { value: "CIP", label: "CIP - Tashish va sug‘urta to‘langan ... gacha" },
  { value: "DAP", label: "DAP - Joyiga yetkazib berish" },
  { value: "DPU", label: "DPU - Tushirilgan holda yetkazib berish" },
  { value: "DDP", label: "DDP - Boj to‘langan holda yetkazib berish" },
];

/** Manzil bojxona postlari (namunaviy ro'yxat — rasmiy tasniflagich bilan almashtiriladi). */
export const DEST_POSTS = [
  { value: "26002", label: "26002 - Toshkent-tovar TIF" },
  { value: "26015", label: "26015 - Toshkent “Avtoyuk” posti" },
  { value: "03002", label: "03002 - Do‘stlik chegara posti (Andijan)" },
  { value: "10101", label: "10101 - Yallama chegara posti" },
];

/** Vaqtincha saqlash omborlari (namunaviy ro'yxat). */
export const WAREHOUSES = [
  { value: "1", label: "Toshkent BVO-1" },
  { value: "2", label: "Toshkent BVO-2" },
  { value: "3", label: "Andijon BVO" },
];

export const TOVAR_TOIFA = [
  { value: "tech", label: "Texnologik" },
  { value: "consumer", label: "Iste’mol mollari" },
  { value: "raw", label: "Xom ashyo" },
  { value: "food", label: "Oziq-ovqat" },
  { value: "equipment", label: "Uskuna va jihozlar" },
];

export const TOVAR_GURUH = [
  { value: "cooling", label: "Havoni sovutish" },
  { value: "electronics", label: "Elektronika" },
  { value: "auto_parts", label: "Avtomobil ehtiyot qismlari" },
  { value: "textile", label: "To‘qimachilik" },
  { value: "construction", label: "Qurilish materiallari" },
  { value: "other", label: "Boshqa" },
];

export const PACK_TYPES = [
  { value: "CT", label: "Karton quti" },
  { value: "PX", label: "Palet" },
  { value: "BG", label: "Qop" },
  { value: "CR", label: "Yashik" },
  { value: "BX", label: "Quti" },
  { value: "NE", label: "Qadoqlanmagan" },
];

/** Valyuta kodi ("840") yoki harf kodi ("USD") → harf kodi. */
export function currencyCode(v?: string | null): string {
  if (!v) return "";
  return CURRENCIES.find((c) => c.value === v || c.label === v)?.label ?? v;
}

/** Ro'yxatdan qiymat → nom. */
export function optionLabel(list: { value: string; label: string }[], v?: string | null): string {
  if (!v) return "";
  return list.find((o) => o.value === v)?.label ?? v;
}
