/** Lookup data used across the declaration wizard. */

export const PERSON_COUNTRIES = [
  { value: "417", label: "417 - Qirg‘iziston", flag: "🇰🇬" },
  { value: "860", label: "860 - O‘zbekiston", flag: "🇺🇿" },
  { value: "156", label: "156 - Xitoy", flag: "🇨🇳" },
  { value: "643", label: "643 - Rossiya", flag: "🇷🇺" },
  { value: "398", label: "398 - Qozog‘iston", flag: "🇰🇿" },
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
];

export const CURRENCIES = [
  { value: "840", label: "USD" },
  { value: "978", label: "EUR" },
  { value: "860", label: "UZS" },
  { value: "156", label: "CNY" },
  { value: "643", label: "RUB" },
];

export const UNITS = [
  { value: "796", label: "dona" },
  { value: "166", label: "kg" },
  { value: "006", label: "m" },
  { value: "112", label: "litr" },
];

export type CargoDocRow = {
  no: number;
  code: string;
  type: string;
  num: string;
  date: string;
};

export const CARGO_DOCS: CargoDocRow[] = [
  { no: 1, code: "0271", type: "CMR — Xalqaro yuk xati", num: "KG 0045047", date: "03.04.2026" },
  { no: 2, code: "0380", type: "Invoys", num: "INV-2026-118", date: "02.04.2026" },
];

export type GoodRow = {
  no: number;
  hs: string;
  name: string;
  origin: string;
  unit: string;
  qty: string;
  net: string;
  gross: string;
  value: string;
  currency: string;
};

export const GOODS: GoodRow[] = [
  {
    no: 1,
    hs: "8708299009",
    name: "Avtomobil ehtiyot qismlari",
    origin: "🇨🇳 Xitoy",
    unit: "dona",
    qty: "1 200",
    net: "4 800",
    gross: "5 100",
    value: "18 400.00",
    currency: "USD",
  },
  {
    no: 2,
    hs: "8544429009",
    name: "Elektr kabellari",
    origin: "🇨🇳 Xitoy",
    unit: "kg",
    qty: "800",
    net: "2 100",
    gross: "2 250",
    value: "6 750.00",
    currency: "USD",
  },
];

export type GenDoc = {
  code: string;
  title: string;
  status: "ready" | "pending";
};

export const GEN_DOCS: GenDoc[] = [
  { code: "AT", title: "Tranzit deklaratsiyasi (AT20260229871)", status: "ready" },
  { code: "TIR", title: "TIR Carnet ilovasi", status: "ready" },
  { code: "DV", title: "Bojxona qiymati to‘g‘risida ma’lumot (DTS)", status: "pending" },
  { code: "QR", title: "QR-kodli kuzatuv varaqasi", status: "ready" },
];

/* ===== Step 3 (Yuk) lookups ===== */
export const DELIVERY_TERMS = [
  { value: "CIP", label: "CIP - Tashish va sug‘urta to‘langan ... gacha" },
  { value: "CIF", label: "CIF - Qiymat, sug‘urta va navlon" },
  { value: "FOB", label: "FOB - Bortga yetkazib berish" },
  { value: "EXW", label: "EXW - Korxonadan" },
  { value: "DAP", label: "DAP - Joyiga yetkazib berish" },
];

export const SENDERS = [
  { value: "ningbo", label: "- NINGBO AUX IMP.& EXP CO LTD" },
  { value: "huawei", label: "- HUAWEI TECH CO LTD" },
];

export const RECEIVERS = [
  { value: "207120093", label: "207120093 - ELECTROMAX XK" },
  { value: "301445120", label: "301445120 - GLOBAL TRADE MCHJ" },
];

export const DEST_POSTS = [
  { value: "26002", label: "26002 - Toshkent-tovar TIF" },
  { value: "26015", label: "26015 - Toshkent “Avtoyuk” posti" },
];

export const WAREHOUSES = [{ value: "1", label: "Toshkent BVO-1" }];

export const TOVAR_TOIFA = [
  { value: "tech", label: "Texnologik" },
  { value: "consumer", label: "Iste’mol mollari" },
  { value: "raw", label: "Xom ashyo" },
];

export const TOVAR_GURUH = [
  { value: "cooling", label: "Havoni sovutish" },
  { value: "electronics", label: "Elektronika" },
];

export const PACK_TYPES = [
  { value: "CT", label: "Karton quti" },
  { value: "PX", label: "Palet" },
  { value: "BG", label: "Qop" },
];

export type Step3Good = {
  no: number;
  hs: string;
  toifa: string;
  guruh: string;
  brand: string;
  name: string;
  currency: string;
};

export const STEP3_GOODS: Step3Good[] = [
  {
    no: 1,
    hs: "841510",
    toifa: "Технологик",
    guruh: "Хавони совутиш",
    brand: 'КОНДИЦИОНЕР "AUX"',
    name: 'КОНДИЦИОНЕР "AUX"',
    currency: "USD",
  },
];

export const FX_RATES = [
  { code: "USD", flag: "🇺🇸", rate: "12149.84", change: "+7.74", up: true },
  { code: "EUR", flag: "🇪🇺", rate: "14003.91", change: "-76.07", up: false },
  { code: "RUB", flag: "🇷🇺", rate: "151.1", change: "+0.57", up: true },
];

export const COUNTRIES_ORIGIN = [
  { value: "156", label: "Xitoy", flag: "🇨🇳" },
  { value: "860", label: "O‘zbekiston", flag: "🇺🇿" },
  { value: "643", label: "Rossiya", flag: "🇷🇺" },
  { value: "276", label: "Germaniya", flag: "🇩🇪" },
  { value: "792", label: "Turkiya", flag: "🇹🇷" },
];
