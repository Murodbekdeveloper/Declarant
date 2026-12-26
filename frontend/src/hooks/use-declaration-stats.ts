"use client";

import { useEffect, useState } from "react";
import { DECLARATIONS_CHANGED, declarationStats, type DeclarationStats } from "@/lib/api";

/** Yuborilgan/qoralama hisoblagichlari; deklaratsiya o'zgarganda qayta yuklanadi. */
export function useDeclarationStats(): DeclarationStats | null {
  const [stats, setStats] = useState<DeclarationStats | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      declarationStats()
        .then((s) => alive && setStats(s))
        .catch(() => undefined);
    load();
    window.addEventListener(DECLARATIONS_CHANGED, load);
    return () => {
      alive = false;
      window.removeEventListener(DECLARATIONS_CHANGED, load);
    };
  }, []);
  return stats;
}

/** Jami yuborilgan (qoralamalarsiz) va tasdiqlangan soni. */
export function sentTotals(s: DeclarationStats | null) {
  if (!s) return null;
  const cats = ["avto", "temir-yol", "energiya", "e-kommersiya"] as const;
  let total = 0;
  let confirmed = 0;
  for (const c of cats) {
    total += s[c]?.total ?? 0;
    confirmed += s[c]?.CONFIRMED ?? 0;
  }
  return { total, confirmed, drafts: s.drafts ?? 0 };
}
