"use client";

import { useT } from "@/i18n/i18n-provider";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type Step = { id: number; label: string };

export function Stepper({
  steps,
  current,
  onSelect,
}: {
  steps: Step[];
  current: number;
  onSelect?: (id: number) => void;
}) {
  const t = useT();
  return (
    <div className="flex items-start justify-between px-2 py-2">
      {steps.map((step, i) => {
        const state =
          step.id < current ? "done" : step.id === current ? "active" : "todo";
        return (
          <div key={step.id} className="relative flex flex-1 flex-col items-center">
            {/* connector */}
            {i > 0 && (
              <span
                className={cn(
                  "absolute right-1/2 top-6 -z-0 h-[3px] w-full",
                  step.id <= current ? "bg-cargo-blue" : "bg-slate-200",
                )}
              />
            )}

            <button
              type="button"
              onClick={() => onSelect?.(step.id)}
              className="z-10 grid place-items-center"
            >
              <motion.span
                initial={false}
                animate={{ scale: state === "active" ? 1.12 : 1 }}
                transition={{ type: "spring", stiffness: 320, damping: 20 }}
                className={cn(
                  "grid size-12 place-items-center rounded-full text-lg font-semibold transition-colors",
                  state === "active" &&
                    "bg-cargo-blue text-white shadow-[0_8px_20px_-6px_rgba(70,128,255,.8)]",
                  state === "done" && "bg-cargo-green text-white",
                  state === "todo" && "bg-slate-300 text-white",
                )}
              >
                {state === "done" ? <Check className="size-6" /> : step.id}
              </motion.span>
            </button>

            <span
              className={cn(
                "mt-3 max-w-[130px] text-center text-[13px] font-medium leading-tight",
                state === "todo" ? "text-slate-400" : "text-slate-700",
              )}
            >
              {t(step.label)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
