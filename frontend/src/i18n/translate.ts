import type { Locale } from "./config";
import ru from "./dictionaries/ru";
import en from "./dictionaries/en";
import countriesRu from "./dictionaries/countries.ru";
import countriesEn from "./dictionaries/countries.en";

const DICTIONARIES: Record<Exclude<Locale, "uz">, Record<string, string>> = {
  ru: { ...countriesRu, ...ru },
  en: { ...countriesEn, ...en },
};

export type TParams = Record<string, string | number>;
export type TFunction = (text: string, params?: TParams) => string;

/**
 * O'zbekcha matnni tanlangan tilga o'giradi. Tarjima topilmasa — o'zbekcha matn qaytadi.
 * `{name}` ko'rinishidagi joylar `params` dan to'ldiriladi: t("{n} ta fayl", { n: 3 }).
 */
export function translate(locale: Locale, text: string, params?: TParams): string {
  let out = locale === "uz" ? text : (DICTIONARIES[locale][text] ?? text);
  if (params) {
    out = out.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
  }
  return out;
}

export function makeT(locale: Locale): TFunction {
  return (text, params) => translate(locale, text, params);
}
