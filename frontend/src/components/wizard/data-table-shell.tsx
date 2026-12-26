"use client";

import { useT } from "@/i18n/i18n-provider";
import { ArrowUpDown, Loader2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useFxRates } from "@/hooks/use-fx-rates";
import { cn } from "@/lib/utils";

const ROW_OPTIONS = ["10", "15", "25", "50"];

/** Jadval tepasi: qatorlar soni (chapda) + qidiruv (o'ngda). */
export function TableControls({
  rows,
  onRows,
  query,
  onQuery,
}: {
  rows: number;
  onRows: (n: number) => void;
  query: string;
  onQuery: (q: string) => void;
}) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
      <div className="flex items-center gap-2 text-[13.5px] text-slate-600">
        <Select value={String(rows)} onValueChange={(v) => v && onRows(Number(v))}>
          <SelectTrigger className="h-9 w-[72px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ROW_OPTIONS.map((n) => (
              <SelectItem key={n} value={n}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {t("qatorlar soni")}
      </div>
      <label className="flex items-center gap-2 text-[13.5px] text-slate-600">
        {t("Qidirish:")}
        <Input className="h-9 w-56" value={query} onChange={(e) => onQuery(e.target.value)} />
      </label>
    </div>
  );
}

/** Ro'yxatni qidiruv + sahifalash. */
export function paginate<T>(items: T[], page: number, rows: number) {
  const pages = Math.max(1, Math.ceil(items.length / rows));
  const p = Math.min(Math.max(1, page), pages);
  const start = (p - 1) * rows;
  return { page: p, pages, start, slice: items.slice(start, start + rows) };
}

/** DataTables uslubidagi sarlavha katagi. */
export function SortTh({
  children,
  className,
  sortable = false,
}: {
  children?: React.ReactNode;
  className?: string;
  sortable?: boolean;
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
        {sortable && <ArrowUpDown className="size-3 text-slate-400" />}
      </span>
    </th>
  );
}

export function TablePagination({
  info,
  page,
  pages,
  onPage,
}: {
  info: string;
  page: number;
  pages: number;
  onPage: (p: number) => void;
}) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 text-[13.5px] text-slate-500">
      <span>{info}</span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" className="h-8" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {t("Avvalgi")}
        </Button>
        {Array.from({ length: pages }, (_, i) => (
          <Button
            key={i}
            size="sm"
            variant={i + 1 === page ? "default" : "outline"}
            onClick={() => onPage(i + 1)}
            className={cn("h-8 w-8 p-0", i + 1 === page && "bg-cargo-blue text-white hover:bg-cargo-blue-600")}
          >
            {i + 1}
          </Button>
        ))}
        <Button
          variant="outline"
          size="sm"
          className="h-8"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          {t("Keyingi")}
        </Button>
      </div>
    </div>
  );
}

const FX_SHOWN = [
  { code: "USD", flag: "🇺🇸" },
  { code: "EUR", flag: "🇪🇺" },
  { code: "RUB", flag: "🇷🇺" },
];

/** Markaziy bank kurslari (cbu.uz). */
export function FxWidget() {
  const t = useT();
  const { data, error } = useFxRates();
  return (
    <div className="rounded-lg border border-slate-200 px-4 py-3" data-testid="fx-widget">
      <div className="flex items-center justify-around gap-4">
        {FX_SHOWN.map(({ code, flag }) => {
          const r = data?.rates.find((x) => x.code === code);
          return (
            <div key={code} className="flex items-center gap-2">
              <span className="text-xl">{flag}</span>
              <div className="leading-tight">
                <div className="text-[12px] font-semibold text-slate-500">{code}</div>
                <div className="text-[15px] font-bold text-slate-800 tabular-nums">
                  {r ? r.rate.toFixed(2) : error ? "—" : <Loader2 className="size-4 animate-spin text-slate-300" />}
                </div>
                {r && (
                  <div className={cn("text-[11px] font-medium", r.diff >= 0 ? "text-cargo-green" : "text-cargo-red")}>
                    {r.diff >= 0 ? "+" : ""}
                    {r.diff.toFixed(2)}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-1.5 text-center text-[10.5px] text-slate-400">
        {error ? t("Kurslar olinmadi") : data ? `${t("Markaziy bank")} · ${data.date ?? ""}` : t("Yuklanmoqda...")}
      </p>
    </div>
  );
}
