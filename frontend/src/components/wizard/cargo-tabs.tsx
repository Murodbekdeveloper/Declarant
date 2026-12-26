"use client";

import { useT } from "@/i18n/i18n-provider";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export type CargoTab = { label: string; content: React.ReactNode };

export function CargoTabs({ tabs }: { tabs: CargoTab[] }) {
  const [active, setActive] = useState(0);
  const t = useT();

  return (
    <div>
      <div className="flex flex-wrap gap-1 border-b-[3px] border-cargo-blue">
        {tabs.map((tab, i) => (
          <button
            key={tab.label}
            type="button"
            onClick={() => setActive(i)}
            className={cn(
              "rounded-t-lg px-5 py-3 text-center text-[14px] font-semibold leading-tight transition-colors",
              i === active
                ? "bg-cargo-blue text-white"
                : "border border-b-0 border-slate-200 text-cargo-blue hover:bg-cargo-blue/5",
            )}
          >
            {t(tab.label)}
          </button>
        ))}
      </div>

      <div className="pt-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {tabs[active].content}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
