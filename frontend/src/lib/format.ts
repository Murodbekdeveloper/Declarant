import { TRANSPORT_TYPES } from "@/lib/nav";
import { findCountry } from "@/lib/countries";
import { CURRENCIES } from "@/lib/options";

/** Tarjima funksiyasi (berilmasa — o'zbekcha matn o'zgarmaydi). */
type Tr = (text: string) => string;
const same: Tr = (s) => s;

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function formatDate(v?: string | null): string {
  if (!v) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : v;
}

/** "156" → "156 - Xitoy" (ma'lum bo'lmasa kodning o'zi) */
export function countryLabel(code?: string | null, t: Tr = same): string {
  if (!code) return "—";
  const c = findCountry(code);
  return c ? t(c.label) : code;
}

export function transportLabel(code?: string | null, t: Tr = same): string {
  if (!code) return "—";
  const x = TRANSPORT_TYPES.find((y) => y.value === code);
  return x ? `${x.emoji} ${t(x.label)}` : code;
}

export function currencyLabel(code?: string | null): string {
  if (!code) return "";
  const c = (CURRENCIES as { value: string; label: string }[]).find((x) => x.value === code);
  return c?.label ?? code;
}

export function formatNumber(n?: number | null, digits = 2): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return n.toLocaleString("ru-RU", { maximumFractionDigits: digits });
}

export function formatBytes(n?: number | null): string {
  if (!n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
