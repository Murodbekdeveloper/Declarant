"use client";

import { useT } from "@/i18n/i18n-provider";
import { useEffect, useRef, useState } from "react";
import { Search, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Input } from "@/components/ui/input";
import type { TnvedRow } from "@/lib/tnved-mock";
import { cn } from "@/lib/utils";

/** Builds the same DataTables query the original page sends. */
function buildQuery(search: string, echo: number) {
  const p = new URLSearchParams({
    sEcho: String(echo),
    iColumns: "5",
    iDisplayStart: "0",
    iDisplayLength: "8",
    mDataProp_0: "id",
    mDataProp_1: "id",
    mDataProp_2: "name",
    mDataProp_3: "unit1",
    mDataProp_4: "unit2",
    bSearchable_1: "true",
    bSortable_1: "true",
    sSearch: search,
    iSortCol_0: "1",
    sSortDir_0: "desc",
    iSortingCols: "1",
  });
  return p.toString();
}

/**
 * TIF TN kodi qidiruvi. Boshqariladigan komponent: `value` — maydondagi matn (kod),
 * `onChange` — foydalanuvchi yozganda, `onSelect` — ro'yxatdan tanlanganda.
 */
export function TnvedSearch({
  value,
  onChange,
  onSelect,
}: {
  value: string;
  onChange: (q: string) => void;
  onSelect: (row: TnvedRow) => void;
}) {
  const [rows, setRows] = useState<TnvedRow[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const echo = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const t = useT();

  // Tashqariga bosilganda yopish
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function search(q: string) {
    setLoading(true);
    const my = ++echo.current;
    try {
      const res = await fetch(`/reference/api/tnvedList/0?${buildQuery(q, my)}`, {
        credentials: "include",
      });
      const data = await res.json();
      if (my !== echo.current) return; // eskirgan javob
      setRows(Array.isArray(data?.aaData) ? data.aaData : []);
      setOpen(true);
    } catch {
      if (my !== echo.current) return;
      setRows([]);
      setOpen(true);
    } finally {
      if (my === echo.current) setLoading(false);
    }
  }

  function handleType(q: string) {
    onChange(q);
    if (timer.current) clearTimeout(timer.current);
    // Yozish to'xtagach 300 ms o'tib qidiramiz
    timer.current = setTimeout(() => {
      if (q.trim().length >= 1) void search(q.trim());
      else setOpen(false);
    }, 300);
  }

  return (
    <div ref={boxRef} className="relative">
      <div className="flex gap-2">
        <Input
          value={value}
          onChange={(e) => handleType(e.target.value)}
          onFocus={() => rows.length && setOpen(true)}
          placeholder={t("Kod yoki nomini kiriting")}
        />
        <button
          type="button"
          onClick={() => void search(value.trim())}
          className="grid size-10 shrink-0 place-items-center rounded-md bg-cargo-blue text-white transition hover:bg-cargo-blue-600"
        >
          {loading ? <Loader2 className="size-5 animate-spin" /> : <Search className="size-5" />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.ul
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute z-50 mt-1 max-h-72 w-[min(560px,90vw)] overflow-auto rounded-md border border-slate-200 bg-white shadow-lg"
          >
            {rows.length === 0 && (
              <li className="px-3 py-3 text-center text-[13px] text-slate-400">
                {loading ? t("Qidirilmoqda...") : t("Ma’lumot topilmadi")}
              </li>
            )}
            {rows.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(r);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-start gap-3 px-3 py-2 text-left transition hover:bg-cargo-blue/5",
                  )}
                >
                  <span className="mt-0.5 shrink-0 font-mono text-[13px] font-semibold text-cargo-blue">
                    {r.id}
                  </span>
                  <span className="flex-1 text-[13px] text-slate-600">{r.name}</span>
                  <span className="shrink-0 text-[12px] text-slate-400">{r.unit1}</span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
