"use client";

import { ArrowUpDown } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FX_RATES } from "@/lib/options";
import { cn } from "@/lib/utils";

/** Header strip: rows-per-page select (left) + search box (right) — like the original DataTables. */
export function TableControls({ defaultRows = "10" }: { defaultRows?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
      <div className="flex items-center gap-2 text-[13.5px] text-slate-600">
        <Select defaultValue={defaultRows}>
          <SelectTrigger className="h-9 w-[72px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {["10", "15", "25", "50"].map((n) => (
              <SelectItem key={n} value={n}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        qatorlar soni
      </div>
      <label className="flex items-center gap-2 text-[13.5px] text-slate-600">
        Qidirish (Enterni bosing):
        <Input className="h-9 w-56" />
      </label>
    </div>
  );
}

/** Lavender DataTables-style sortable header cell. */
export function SortTh({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      className={cn(
        "border-b border-slate-300 bg-[#e8ebf7] px-3 py-2.5 text-left text-[13px] font-semibold text-slate-700",
        className,
      )}
    >
      <span className="inline-flex items-center gap-1.5">
        {children}
        <ArrowUpDown className="size-3 text-slate-400" />
      </span>
    </th>
  );
}

export function TablePagination({
  info,
  pages = 0,
}: {
  info: string;
  pages?: number;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 text-[13.5px] text-slate-500">
      <span>{info}</span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" className="h-8">
          Avvalgi
        </Button>
        {Array.from({ length: pages }, (_, i) => (
          <Button
            key={i}
            size="sm"
            className="h-8 w-8 bg-cargo-blue p-0 text-white hover:bg-cargo-blue-600"
          >
            {i + 1}
          </Button>
        ))}
        <Button variant="outline" size="sm" className="h-8">
          Keyingi
        </Button>
      </div>
    </div>
  );
}

/** Live FX rate widget shown on the goods tab. */
export function FxWidget() {
  return (
    <div className="flex items-center justify-around gap-4 rounded-lg border border-slate-200 px-4 py-3">
      {FX_RATES.map((r) => (
        <div key={r.code} className="flex items-center gap-2">
          <span className="text-xl">{r.flag}</span>
          <div className="leading-tight">
            <div className="text-[12px] font-semibold text-slate-500">{r.code}</div>
            <div className="text-[15px] font-bold text-slate-800">{r.rate}</div>
            <div className={cn("text-[11px] font-medium", r.up ? "text-cargo-green" : "text-cargo-red")}>
              {r.change}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
