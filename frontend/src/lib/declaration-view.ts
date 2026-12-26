/**
 * Deklaratsiyani ko'rsatish (batafsil oyna, 5-qadam, chop etish sahifasi) uchun umumiy ta'riflar:
 * bo'limlar, maydon nomlari va qiymatni o'qiladigan ko'rinishga keltirish.
 */
import type { TFunction } from "@/i18n/translate";
import { CUSTOMS_POSTS } from "@/lib/nav";
import {
  DECLARANT_TYPES,
  DECLARATION_CATEGORIES,
  DELIVERY_TERMS,
  DEST_POSTS,
  KAFOLAT_TYPES,
  PERSON_TYPES,
  WAREHOUSES,
} from "@/lib/options";
import { countryLabel, formatDate, transportLabel } from "@/lib/format";

export type Section = { title: string; fields: [string, string][] };

export const SECTIONS: Section[] = [
  {
    title: "Umumiy ma'lumotlar",
    fields: [
      ["transport_type", "Transport turi"],
      ["customs_post_sender", "Jo‘natuvchi bojxona posti"],
      ["start_country", "Yuk boshlangan davlat"],
      ["end_country", "Yuk tugaydigan davlat"],
      ["declarant_type", "Deklarant"],
      ["declaration_category", "Deklaratsiya bo‘limi"],
      ["transport_with_cargo", "Transport yuk bilanmi?"],
      ["transport_as_goods", "Transport tovar sifatidami?"],
      ["weight_gabarit_ok", "Transport vazn va gabaritlari me’yorlarga mosmi?"],
    ],
  },
  {
    title: "Tashuvchi",
    fields: [
      ["carrier.person_type", "Shaxs turi"],
      ["carrier.name", "Nomi"],
      ["carrier.tax_id", "STIR"],
      ["carrier.country", "Davlati"],
      ["carrier.phone", "Telefon"],
      ["carrier.email", "Elektron pochta"],
    ],
  },
  {
    title: "Transport",
    fields: [
      ["transport.plate", "Davlat raqami"],
      ["transport.trailer_plate", "Tirkama raqami"],
      ["transport.make_model", "Modeli/markasi"],
      ["transport.vin", "VIN"],
      ["transport.year", "Ishlab chiqarilgan yili"],
      ["transport.country", "Ro'yxatdan o'tgan davlat"],
      ["transport.unladen_mass_kg", "Yuksiz vazni (kg)"],
      ["transport.engine_power_hp", "Dvigatel quvvati (ot kuchi)"],
      ["transport.no_permit", "Tashish uchun ruxsatnoma talab etilmaydi"],
    ],
  },
  {
    title: "Haydovchi",
    fields: [
      ["driver.last_name", "Familiya"],
      ["driver.first_name", "Ism"],
      ["driver.passport_number", "Pasport"],
      ["driver.jshshir", "JShShIR"],
      ["driver.citizenship", "Fuqaroligi"],
      ["driver.phone", "Telefon"],
      ["driver.address", "Manzili"],
    ],
  },
  {
    title: "Broker",
    fields: [
      ["broker.person_type", "Shaxs turi"],
      ["broker.name", "Nomi"],
      ["broker.tax_id", "STIR"],
      ["broker.country", "Davlati"],
      ["broker.phone", "Telefon"],
      ["broker.email", "Elektron pochta"],
    ],
  },
  {
    title: "Yuk hujjatlari",
    fields: [
      ["cargo_docs.smr_number", "CMR raqami"],
      ["cargo_docs.smr_date", "CMR sanasi"],
      ["cargo_docs.invoice_number", "Invoys raqami"],
      ["cargo_docs.invoice_date", "Invoys sanasi"],
      ["cargo_docs.delivery_terms", "Yetkazib berish sharti"],
      ["cargo_docs.delivery_place", "Yetkazib berish joyi"],
      ["cargo_docs.packages_count", "Joylar soni"],
      ["cargo_docs.weight_kg", "Vazn (kg)"],
      ["cargo_docs.sender", "Jo'natuvchi"],
      ["cargo_docs.receiver", "Qabul qiluvchi"],
      ["cargo_docs.dest_post", "Manzil bojxona posti"],
      ["cargo_docs.warehouse", "Yuk tushiriladigan bojxona ombori"],
    ],
  },
  {
    title: "Kafolat",
    fields: [
      ["guarantee.type", "Kafolat turi"],
      ["guarantee.extra_number", "Qo‘shimcha raqami"],
      ["guarantee.diplomatic", "Diplomatik yuk"],
    ],
  },
];

const OPTION_LISTS: Record<string, { value: string; label: string }[]> = {
  customs_post_sender: CUSTOMS_POSTS,
  declarant_type: DECLARANT_TYPES,
  declaration_category: DECLARATION_CATEGORIES,
  "carrier.person_type": PERSON_TYPES,
  "broker.person_type": PERSON_TYPES,
  "cargo_docs.delivery_terms": DELIVERY_TERMS,
  "cargo_docs.dest_post": DEST_POSTS,
  "cargo_docs.warehouse": WAREHOUSES,
  "guarantee.type": KAFOLAT_TYPES,
};

/** Kod/qiymat → o'qiladigan matn (bo'sh bo'lsa ""). */
export function displayValue(key: string, v: unknown, t: TFunction): string {
  if (v === null || v === undefined || v === "") return "";
  const s = String(v);
  if (key === "transport_type") return transportLabel(s, t);
  if (key.endsWith("country") || key.endsWith("citizenship")) return countryLabel(s, t);
  const list = OPTION_LISTS[key];
  if (list) {
    const o = list.find((x) => x.value === s);
    return o ? t(o.label) : s;
  }
  if (s === "ha") return t("Ha");
  if (s === "yoq") return t("Yo‘q");
  if (key.endsWith("_date")) return formatDate(s);
  return s;
}

/** Yuborishdan oldin tekshiriladigan asosiy maydonlar (qaysi qadamda to'ldiriladi). */
export const REQUIRED_FIELDS: { key: string; label: string; step: number }[] = [
  { key: "transport_type", label: "Transport turi", step: 1 },
  { key: "start_country", label: "Yuk tashish boshlangan mamlakat", step: 1 },
  { key: "end_country", label: "Yuk tashish tugallanadigan mamlakat", step: 1 },
  { key: "carrier.name", label: "Tashuvchi nomi", step: 2 },
  { key: "transport.plate", label: "Davlat raqami", step: 2 },
  { key: "driver.last_name", label: "Haydovchi familiyasi", step: 2 },
  { key: "cargo_docs.smr_number", label: "SMR raqami", step: 3 },
  { key: "cargo_docs.sender", label: "Yuk jo‘natuvchi", step: 3 },
  { key: "cargo_docs.receiver", label: "Yuk qabul qiluvchi", step: 3 },
];

/** Forma ichida to'ldirilgan maydonlar soni (service/meta kalitlarisiz). */
export function countFilled(f: Record<string, unknown> | null | undefined): number {
  return Object.entries(f ?? {}).filter(
    ([k, v]) => k !== "additional_docs" && k !== "declaration_category" && v !== null && v !== undefined && String(v).trim() !== "",
  ).length;
}
