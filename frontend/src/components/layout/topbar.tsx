"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Home, Mail, Send, ChevronDown, User, Menu, Users } from "lucide-react";
import { NAV } from "@/lib/nav";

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

function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const pad = (n: number) => n.toString().padStart(2, "0");

export function Topbar({ title }: { title?: string }) {
  const pathname = usePathname();
  const heading = title ?? titleFromPath(pathname);
  const now = useClock();
  const dateStr = now
    ? `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()}, ${WEEKDAYS[now.getDay()]}`
    : "";
  const timeStr = now ? `${pad(now.getHours())} : ${pad(now.getMinutes())} : ${pad(now.getSeconds())}` : "";

  return (
    <header className="sticky top-0 z-30 flex h-[60px] items-center gap-4 bg-gradient-to-r from-cargo-blue to-cargo-cyan px-4 text-white shadow-md md:px-6">
      {/* hamburger + breadcrumb */}
      <button className="grid size-9 place-items-center rounded-md transition hover:bg-white/15">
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

      {/* user counters */}
      <div className="ml-auto hidden items-center gap-2 text-[12px] leading-tight md:ml-6 lg:flex">
        <Users className="size-5 opacity-90" />
        <div className="flex flex-col">
          <span className="opacity-90">
            Ro‘yxatdan o‘tgan foydalanuvchilar: <b>48 920</b>
          </span>
          <span className="opacity-90">
            Faol foydalanuvchilar: <b>1 274</b>
          </span>
        </div>
      </div>

      {/* right actions */}
      <div className="ml-auto flex items-center gap-1 md:ml-3">
        <IconBtn>
          <Mail className="size-5" />
        </IconBtn>
        <IconBtn>
          <Send className="size-5" />
        </IconBtn>
        <button className="flex items-center gap-1 rounded-md px-2 py-1.5 text-sm font-medium transition hover:bg-white/15">
          <span className="text-base">🇺🇿</span>
          <span>O‘z</span>
          <ChevronDown className="size-4" />
        </button>
        <IconBtn>
          <User className="size-5" />
        </IconBtn>
      </div>
    </header>
  );
}

function IconBtn({ children }: { children: React.ReactNode }) {
  return (
    <button className="grid size-9 place-items-center rounded-full transition hover:bg-white/15">
      {children}
    </button>
  );
}
