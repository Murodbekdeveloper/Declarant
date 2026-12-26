/** Sayt tillari. Asosiy (manba) til — o'zbekcha: komponentlardagi matnlar o'zbekcha yoziladi,
 *  ruscha/inglizcha tarjimalar `dictionaries/` da (kalit = o'zbekcha matn). */
export const LOCALES = ["uz", "ru", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "uz";
/** Tanlangan til shu cookie'da saqlanadi (server ham, klient ham o'qiydi). */
export const LOCALE_COOKIE = "lang";

export const LOCALE_META: Record<Locale, { short: string; name: string; flag: string; intl: string }> = {
  uz: { short: "O‘z", name: "O‘zbekcha", flag: "🇺🇿", intl: "uz-UZ" },
  ru: { short: "Ру", name: "Русский", flag: "🇷🇺", intl: "ru-RU" },
  en: { short: "En", name: "English", flag: "🇬🇧", intl: "en-GB" },
};

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}
