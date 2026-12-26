import type { DeclarationCategory } from "@/lib/api";

/** "Yuborilgan deklaratsiyalar" bo'limlari (server va client komponentlar uchun umumiy). */
export const CATEGORY_TITLES: Record<DeclarationCategory, string> = {
  avto: "Avto transport",
  "temir-yol": "Temir yo‘l transporti",
  energiya: "Energiya resurslari",
  "e-kommersiya": "E-Kommersiya",
};

export const CATEGORIES = Object.keys(CATEGORY_TITLES) as DeclarationCategory[];

export function isCategory(v: string): v is DeclarationCategory {
  return (CATEGORIES as string[]).includes(v);
}

/** Forma maydonlaridan bo'lim (backend `resolveCategory` bilan bir xil qoida). */
export function categoryForFields(f: Record<string, unknown>): DeclarationCategory {
  const c = String(f.declaration_category ?? "");
  if (isCategory(c)) return c;
  return String(f.transport_type ?? "") === "50" ? "temir-yol" : "avto";
}
