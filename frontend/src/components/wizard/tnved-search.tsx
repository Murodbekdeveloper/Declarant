"use client";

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

export function TnvedSearch({
  value,
  onSelect,
}: {
  value: string;
  onSelect: (row: TnvedRow) => void;
}) {
  const [query, setQuery] = useState(value);
  const [rows, setRows] = useState<TnvedRow[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const echo = useRef(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => setQuery(value), [value]);

  // close on outside click
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  async function search(q: string) {
    setLoading(true);
    echo.current += 1;
    try {
      const res = await fetch(`/reference/api/tnvedList/0?${buildQuery(q, echo.current)}`, {
        credentials: "include",
      });
      const data = await res.json();
      setRows(Array.isArray(data?.aaData) ? data.aaData : []);
      setOpen(true);
    } catch {
      setRows([]);
      setOpen(true);
    } finally {
      setLoading(false);
    }
  }

  // debounce typing
  useEffect(() => {
    const id = setTimeout(() => {
      if (query.trim().length >= 1) search(query.trim());
    }, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <div ref={boxRef} className="relative">
      <div className="flex gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => rows.length && setOpen(true)}
          placeholder="Kod yoki nomini kiriting"
        />
        <button
          type="button"
          onClick={() => search(query.trim())}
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
                {loading ? "Qidirilmoqda..." : "Ma’lumot topilmadi"}
              </li>
            )}
            {rows.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(r);
                    setQuery(r.id);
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
