import { cookies } from "next/headers";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from "./config";
import { makeT, type TFunction } from "./translate";

/** Server komponentlarda joriy til (cookie'dan). */
export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(v) ? v : DEFAULT_LOCALE;
}

export async function getT(): Promise<TFunction> {
  return makeT(await getLocale());
}

/** Sahifa sarlavhasi: "<tarjima> — CARGO-CUSTOMS" */
export async function pageTitle(uz: string): Promise<string> {
  const t = await getT();
  return `${t(uz)} — CARGO-CUSTOMS`;
}
