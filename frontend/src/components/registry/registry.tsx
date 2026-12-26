"use client";

/**
 * Ro'yxat sahifalari uchun umumiy komponentlar:
 * sarlavha, qidiruv + sahifalashli jadval, holat belgisi, tafsilot oynasi, hook.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Loader2,
  RefreshCw,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/i18n-provider";

// ---------------------------------------------------------------- data hook

export function useAsyncData<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [tick, setTick] = useState(0);
  // Har so'rov kaliti — natija faqat o'sha kalit uchun qabul qilinadi (eski javob yangisini bosmaydi)
  const key = JSON.stringify([deps, tick]);
  const [res, setRes] = useState<{ key: string; data: T | null; error: string | null }>({ key: "", data: null, error: null });

  useEffect(() => {
    let alive = true;
    loader().then(
      (d) => alive && setRes({ key, data: d, error: null }),
      (e: Error) => alive && setRes({ key, data: null, error: e.message }),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const current = res.key === key;
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return {
    data: res.data,
    error: current ? res.error : null,
    loading: !current,
    reload,
  };
}

// ---------------------------------------------------------------- header

export function PageHeader({
  title,
  subtitle,
  icon: Icon,
  actions,
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  actions?: React.ReactNode;
}) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        {Icon && (
          <div className="grid size-11 place-items-center rounded-lg bg-cargo-blue/10 text-cargo-blue">
            <Icon className="size-5" />
          </div>
        )}
        <div>
          <h1 className="text-lg font-semibold text-slate-800">{t(title)}</h1>
          {subtitle && <p className="text-[13px] text-slate-500">{t(subtitle)}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, tone = "blue" }: { label: string; value: number | string; tone?: "blue" | "green" | "amber" | "red" | "slate" }) {
  const t = useT();
  const cls = {
    blue: "text-cargo-blue",
    green: "text-emerald-600",
    amber: "text-amber-600",
    red: "text-rose-600",
    slate: "text-slate-700",
  }[tone];
  return (
    <div className="rounded-xl bg-white px-5 py-4 shadow-sm">
      <div className="text-[12.5px] font-medium text-slate-500">{t(label)}</div>
      <div className={cn("mt-1 text-2xl font-bold", cls)}>{value}</div>
    </div>
  );
}

export function RefreshButton({ onClick, loading }: { onClick: () => void; loading?: boolean }) {
  const t = useT();
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
    >
      <RefreshCw className={cn("size-4", loading && "animate-spin")} />
      {t("Yangilash")}
    </button>
  );
}

// ---------------------------------------------------------------- status badge

const BADGE_TONES: Record<string, { label: string; cls: string }> = {
  DRAFT: { label: "Qoralama", cls: "bg-slate-100 text-slate-600" },
  PENDING_CONFIRMATION: { label: "Tasdiq kutilmoqda", cls: "bg-amber-100 text-amber-700" },
  CONFIRMED: { label: "Tasdiqlangan", cls: "bg-emerald-100 text-emerald-700" },
  REJECTED: { label: "Rad etilgan", cls: "bg-rose-100 text-rose-700" },
  PENDING: { label: "Navbatda", cls: "bg-slate-100 text-slate-600" },
  PROCESSING: { label: "Tahlil qilinmoqda", cls: "bg-blue-100 text-blue-700" },
  COMPLETED: { label: "Tahlil qilingan", cls: "bg-emerald-100 text-emerald-700" },
  FAILED: { label: "Xato", cls: "bg-rose-100 text-rose-700" },
};

export function StatusBadge({ status }: { status: string }) {
  const t = useT();
  const tone = BADGE_TONES[status] ?? { label: status, cls: "bg-slate-100 text-slate-600" };
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-semibold", tone.cls)}>{t(tone.label)}</span>;
}

// ---------------------------------------------------------------- table

export type Column<T> = {
  key: string;
  header: string;
  className?: string;
  render: (row: T, index: number) => React.ReactNode;
  /** Klient tomonda qidirish uchun matn */
  searchValue?: (row: T) => string | null | undefined;
};

export function RegistryTable<T>({
  columns,
  rows,
  loading,
  error,
  onRetry,
  emptyTitle = "Ma'lumot yo'q",
  emptyHint,
  onRowClick,
  rowKey,
  serverSearch,
}: {
  columns: Column<T>[];
  rows: T[] | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyHint?: React.ReactNode;
  onRowClick?: (row: T) => void;
  rowKey: (row: T, i: number) => string;
  /** Berilsa, qidiruv serverga yuboriladi (Enter bosilganda) */
  serverSearch?: (q: string) => void;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [applied, setApplied] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const all = rows ?? [];
    const q = applied.trim().toLowerCase();
    if (!q || serverSearch) return all;
    return all.filter((r) =>
      columns.some((c) => (c.searchValue?.(r) ?? "").toString().toLowerCase().includes(q)),
    );
  }, [rows, applied, columns, serverSearch]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages - 1);
  const pageRows = filtered.slice(current * pageSize, current * pageSize + pageSize);

  const submit = () => {
    setApplied(query);
    setPage(0);
    serverSearch?.(query);
  };

  return (
    <div className="rounded-xl bg-white p-5 shadow-sm">
      {/* controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <label className="flex items-center gap-2 text-[13.5px] text-slate-600">
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(0);
            }}
            className="h-9 rounded-md border border-slate-300 bg-white px-2 text-[13.5px]"
          >
            {[10, 15, 25, 50].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          {t("qatorlar soni")}
        </label>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="flex items-center gap-2"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Qidirish (Enter)")}
              className="h-9 w-64 rounded-md border border-slate-300 pl-8 pr-8 text-[13.5px] outline-none focus:border-cargo-blue"
            />
            {query && (
              <button
                type="button"
                aria-label={t("Tozalash")}
                onClick={() => {
                  setQuery("");
                  setApplied("");
                  setPage(0);
                  serverSearch?.("");
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </form>
      </div>

      {/* table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr>
              <th className="border-b border-slate-300 bg-[#e8ebf7] px-3 py-2.5 text-left font-semibold text-slate-700">№</th>
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={cn(
                    "border-b border-slate-300 bg-[#e8ebf7] px-3 py-2.5 text-left font-semibold whitespace-nowrap text-slate-700",
                    c.className,
                  )}
                >
                  {t(c.header)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && !rows ? (
              <tr>
                <td colSpan={columns.length + 1} className="py-12 text-center text-slate-500">
                  <Loader2 className="mx-auto mb-2 size-6 animate-spin text-cargo-blue" />
                  {t("Yuklanmoqda...")}
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={columns.length + 1} className="py-10 text-center">
                  <AlertCircle className="mx-auto mb-2 size-6 text-rose-500" />
                  <p className="font-medium text-rose-600">{t("Ma'lumotni yuklab bo'lmadi")}</p>
                  <p className="mt-1 text-[12.5px] text-slate-500">{error}</p>
                  {onRetry && (
                    <button onClick={onRetry} className="mt-3 text-[13px] font-medium text-cargo-blue hover:underline">
                      {t("Qayta urinish")}
                    </button>
                  )}
                </td>
              </tr>
            ) : pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="py-12 text-center">
                  <Inbox className="mx-auto mb-2 size-8 text-slate-300" />
                  <p className="font-medium text-slate-600">{applied ? t("Qidiruv bo'yicha hech narsa topilmadi") : t(emptyTitle)}</p>
                  {!applied && emptyHint && <div className="mt-1 text-[12.5px] text-slate-500">{emptyHint}</div>}
                </td>
              </tr>
            ) : (
              pageRows.map((r, i) => (
                <tr
                  key={rowKey(r, i)}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                  className={cn(
                    "border-b border-slate-100 odd:bg-white even:bg-slate-50/60",
                    onRowClick && "cursor-pointer hover:bg-cargo-blue/5",
                  )}
                >
                  <td className="px-3 py-2.5 text-slate-500">{current * pageSize + i + 1}</td>
                  {columns.map((c) => (
                    <td key={c.key} className={cn("px-3 py-2.5 align-top text-slate-700", c.className)}>
                      {c.render(r, current * pageSize + i)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 text-[13.5px] text-slate-500">
        <span>
          {filtered.length
            ? t("{from}–{to} / jami {total} ta", {
                from: current * pageSize + 1,
                to: Math.min(filtered.length, (current + 1) * pageSize),
                total: filtered.length,
              })
            : t("Jami 0 ta")}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 px-2.5 disabled:opacity-40"
          >
            <ChevronLeft className="size-4" /> {t("Avvalgi")}
          </button>
          <span className="px-2 font-semibold text-cargo-blue">
            {current + 1} / {pages}
          </span>
          <button
            disabled={current >= pages - 1}
            onClick={() => setPage(current + 1)}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 px-2.5 disabled:opacity-40"
          >
            {t("Keyingi")} <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- detail drawer

export function DetailDrawer({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const t = useT();
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="font-semibold text-slate-800">{title}</div>
          <button onClick={onClose} aria-label={t("Yopish")} className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
            <X className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-slate-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function KeyValueGrid({ items }: { items: [string, React.ReactNode][] }) {
  const t = useT();
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 text-[13px] sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k} className="border-b border-slate-100 pb-2">
          <dt className="text-[12px] text-slate-500">{t(k)}</dt>
          <dd className="font-medium break-words text-slate-800">{v === null || v === undefined || v === "" ? "—" : v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DangerButton({ onClick, children, busy }: { onClick: () => void; children: React.ReactNode; busy?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      className="inline-flex items-center gap-2 rounded-md border border-rose-300 px-3 py-2 text-[13px] font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
    >
      {busy && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}
