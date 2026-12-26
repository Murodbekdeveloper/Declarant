"use client";

import { useEffect, useState } from "react";
import { getFxRates, type FxResponse } from "@/lib/api";

let cached: Promise<FxResponse> | null = null;

/** Markaziy bank kurslari (sahifa davomida bir marta so'raladi). */
export function useFxRates() {
  const [data, setData] = useState<FxResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    cached ??= getFxRates().catch((e) => {
      cached = null;
      throw e;
    });
    cached.then(
      (d) => alive && setData(d),
      (e: Error) => alive && setError(e.message),
    );
    return () => {
      alive = false;
    };
  }, []);
  return { data, error };
}

/** Summa (valyuta kodi "840"/"USD") → so'm. Kurs topilmasa null. */
export function toUzs(amount: number, currency: string | undefined, fx: FxResponse | null): number | null {
  if (!currency) return null;
  if (currency === "860" || currency === "UZS") return amount;
  const r = fx?.rates.find((x) => x.numeric === currency || x.code === currency);
  return r ? (amount * r.rate) / r.nominal : null;
}
