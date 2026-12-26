"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useDeclarationStats, sentTotals } from "@/hooks/use-declaration-stats";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { NAV, type NavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/i18n-provider";

function isActive(pathname: string, item: NavItem) {
  if (item.href && pathname === item.href) return true;
  return item.children?.some((c) => pathname.startsWith(c.href)) ?? false;
}

function NavRow({ item, badge }: { item: NavItem; badge?: string }) {
  const pathname = usePathname();
  const t = useT();
  const active = isActive(pathname, item);
  const hasChildren = !!item.children?.length;
  const [open, setOpen] = useState(active);
  const Icon = item.icon;

  const rowClasses = cn(
    "group flex items-center gap-3 rounded-md px-3 py-2.5 text-[13.5px] font-medium transition-colors",
    active
      ? "bg-cargo-blue text-white shadow-[0_6px_18px_-6px_rgba(70,128,255,.7)]"
      : "text-slate-300/90 hover:bg-cargo-sidebar-hover hover:text-white",
  );

  const inner = (
    <>
      <Icon className="size-[18px] shrink-0" strokeWidth={1.9} />
      <span className="flex-1 truncate">{t(item.label)}</span>
      {badge && (
        <span className="rounded-full bg-cargo-red px-2 py-0.5 text-[11px] font-semibold text-white">
          {badge}
        </span>
      )}
      {hasChildren && (
        <ChevronRight
          className={cn("size-4 transition-transform duration-200", open && "rotate-90")}
        />
      )}
    </>
  );

  if (!hasChildren && item.href) {
    return (
      <Link href={item.href} className={rowClasses}>
        {inner}
      </Link>
    );
  }

  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} className={cn(rowClasses, "w-full")}>
        {inner}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeInOut" }}
            className="overflow-hidden pl-4"
          >
            {item.children!.map((child) => {
              const childActive = pathname === child.href;
              return (
                <li key={child.href}>
                  <Link
                    href={child.href}
                    className={cn(
                      "relative flex items-center gap-3 rounded-md py-2 pl-6 pr-3 text-[13px] transition-colors",
                      "before:absolute before:left-2 before:size-1.5 before:rounded-full before:bg-current before:opacity-50",
                      childActive
                        ? "text-cargo-cyan font-medium"
                        : "text-slate-400 hover:text-white",
                    )}
                  >
                    {t(child.label)}
                  </Link>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Sidebar({ open = false, onClose }: { open?: boolean; onClose?: () => void }) {
  const t = useT();
  const stats = useDeclarationStats();
  const totals = sentTotals(stats);
  const badgeFor = (item: NavItem): string | undefined => {
    if (item.href === "/declarations/new") return totals && totals.drafts > 0 ? String(totals.drafts) : undefined;
    return item.badge;
  };
  const body = (
    <>
      <div className="flex h-[60px] items-center gap-2.5 px-5">
        <div className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-cargo-green to-emerald-600 text-white">
          <span className="text-base">🛡️</span>
        </div>
        <span className="text-[17px] font-bold tracking-wide text-cargo-green">
          CARGO-CUSTOMS <span className="text-white/90">2</span>
        </span>
      </div>

      {/* Havolani bossa, kichik ekrandagi menyu yopiladi (click bubbling) */}
      <nav className="cargo-scroll flex-1 overflow-y-auto px-3 pb-8" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) onClose?.(); }}>
        {NAV.map((section) => (
          <div key={section.title} className="mt-5 first:mt-2">
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-cargo-blue">
              {t(section.title)}
            </p>
            <ul className="space-y-1">
              {section.items.map((item) => (
                <li key={item.label}>
                  <NavRow item={item} badge={badgeFor(item)} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </>
  );

  return (
    <>
      {/* Katta ekran: doimiy yon panel */}
      <aside className="hidden w-[260px] shrink-0 flex-col bg-cargo-sidebar lg:flex">{body}</aside>

      {/* Kichik ekran: ochiladigan panel */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
          <aside className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col bg-cargo-sidebar shadow-2xl">
            {body}
          </aside>
        </div>
      )}
    </>
  );
}
