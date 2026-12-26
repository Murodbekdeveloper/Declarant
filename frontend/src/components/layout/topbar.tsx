"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Home, Send, ChevronDown, Menu, Check, FileCheck2 } from "lucide-react";
import { useDeclarationStats, sentTotals } from "@/hooks/use-declaration-stats";
import { NAV } from "@/lib/nav";
import { useI18n } from "@/i18n/i18n-provider";
import { LOCALES, LOCALE_META } from "@/i18n/config";
import { cn } from "@/lib/utils";

function titleFromPath(pathname: string): string {
  for (const section of NAV) {
    for (const item of section.items) {
      if (item.href === pathname) return item.label;
      const child = item.children?.find((c) => pathname.startsWith(c.href));
      if (child) return child.label;
    }
  }
  return "Bosh sahifa";
}

const WEEKDAYS = [
  "Yakshanba",
  "Dushanba",
  "Seshanba",
  "Chorshanba",
  "Payshanba",
  "Juma",
  "Shanba",
];

const subscribeClock = (cb: () => void) => {
  const id = setInterval(cb, 1000);
  return () => clearInterval(id);
};

/** Soat: serverda null (gidratsiya nomuvofiqligini oldini olish), brauzerda har soniyada yangilanadi. */
function useClock(): Date | null {
  const ms = useSyncExternalStore(
    subscribeClock,
    () => Math.floor(Date.now() / 1000),
    () => null,
  );
  return useMemo(() => (ms === null ? null : new Date(ms * 1000)), [ms]);
}

const pad = (n: number) => n.toString().padStart(2, "0");

export function Topbar({ title, onMenu }: { title?: string; onMenu?: () => void }) {
  const pathname = usePathname();
  const { t } = useI18n();
  const totals = sentTotals(useDeclarationStats());
  const heading = t(title ?? titleFromPath(pathname));
  const now = useClock();
  const dateStr = now
    ? `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()}, ${t(WEEKDAYS[now.getDay()])}`
    : "";
  const timeStr = now ? `${pad(now.getHours())} : ${pad(now.getMinutes())} : ${pad(now.getSeconds())}` : "";

  return (
    <header className="sticky top-0 z-30 flex h-[60px] items-center gap-4 bg-gradient-to-r from-cargo-blue to-cargo-cyan px-4 text-white shadow-md md:px-6">
      {/* hamburger + breadcrumb */}
      <button
        type="button"
        onClick={onMenu}
        aria-label={t("Menyu")}
        className="grid size-9 place-items-center rounded-md transition hover:bg-white/15 lg:hidden"
      >
        <Menu className="size-5" />
      </button>
      <div className="flex items-center gap-2 text-sm font-medium">
        <Home className="size-[18px]" />
        <span className="opacity-70">/</span>
        <span>{heading}</span>
      </div>

      {/* center: date + clock */}
      <div className="ml-auto hidden flex-col items-center leading-tight md:flex">
        <span className="text-[12px] font-semibold opacity-90">{dateStr}</span>
        <span className="font-mono text-lg font-bold tabular-nums tracking-wider">{timeStr}</span>
      </div>

      {/* real counters */}
      {totals && (
        <div className="ml-auto hidden items-center gap-2 text-[12px] leading-tight md:ml-6 lg:flex" data-testid="topbar-stats">
          <FileCheck2 className="size-5 opacity-90" />
          <div className="flex flex-col">
            <span className="opacity-90">
              {t("Yuborilgan deklaratsiyalar")}: <b>{totals.total}</b>
            </span>
            <span className="opacity-90">
              {t("Tasdiqlangan")}: <b>{totals.confirmed}</b> · {t("Qoralama")}: <b>{totals.drafts}</b>
            </span>
          </div>
        </div>
      )}

      {/* right actions */}
      <div className="ml-auto flex items-center gap-1 md:ml-3">
        <Link
          href="/declarations/sent/avto"
          aria-label={t("Yuborilgan deklaratsiyalar")}
          title={t("Yuborilgan deklaratsiyalar")}
          className="grid size-9 place-items-center rounded-full transition hover:bg-white/15"
        >
          <Send className="size-5" />
        </Link>
        <LanguageSwitcher />
      </div>
    </header>
  );
}

/** Til tanlash: O'zbekcha / Русский / English (cookie'da saqlanadi). */
function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const cur = LOCALE_META[locale];
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t("Tilni tanlash")}
        data-testid="lang-switcher"
        className="flex items-center gap-1 rounded-md px-2 py-1.5 text-sm font-medium transition hover:bg-white/15"
      >
        <span className="text-base">{cur.flag}</span>
        <span>{cur.short}</span>
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <ul
          role="listbox"
          className="absolute right-0 z-50 mt-1 w-44 overflow-hidden rounded-md bg-white py-1 text-slate-700 shadow-lg ring-1 ring-slate-200"
        >
          {LOCALES.map((l) => (
            <li key={l}>
              <button
                type="button"
                role="option"
                aria-selected={l === locale}
                data-locale={l}
                onClick={() => {
                  setOpen(false);
                  if (l !== locale) setLocale(l);
                }}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-2 text-left text-[13.5px] hover:bg-slate-50",
                  l === locale && "font-semibold text-cargo-blue",
                )}
              >
                <span className="text-base">{LOCALE_META[l].flag}</span>
                <span className="flex-1">{LOCALE_META[l].name}</span>
                {l === locale && <Check className="size-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

