"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MoreHorizontal,
  ChevronDown,
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  Clapperboard,
  Search,
} from "lucide-react";
import { Stepper, type Step } from "@/components/wizard/stepper";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TRANSPORT_TYPES } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Step1General } from "@/components/wizard/steps/step1-general";
import { Step2Transport } from "@/components/wizard/steps/step2-transport";
import { Step3Cargo } from "@/components/wizard/steps/step3-cargo";
import { Step4Guarantee } from "@/components/wizard/steps/step4-guarantee";
import { Step5Documents } from "@/components/wizard/steps/step5-documents";
import { AiUpload } from "@/components/wizard/ai-upload";
import { TelegramConfirm } from "@/components/wizard/telegram-confirm";
import { FormProvider } from "@/lib/form-store";

const STEPS: Step[] = [
  { id: 1, label: "Umumiy ma‘lumotlar" },
  { id: 2, label: "Transport to‘g‘risida ma‘lumot" },
  { id: 3, label: "Yuk to‘g‘risida ma‘lumot" },
  { id: 4, label: "Kafolat va yig‘imlar" },
  { id: 5, label: "Hujjatlarni generatsiyalash" },
];

function renderStep(id: number) {
  switch (id) {
    case 1:
      return <Step1General />;
    case 2:
      return <Step2Transport />;
    case 3:
      return <Step3Cargo />;
    case 4:
      return <Step4Guarantee />;
    case 5:
      return <Step5Documents />;
    default:
      return null;
  }
}

export default function NewDeclarationPage() {
  return (
    <FormProvider>
      <NewDeclarationPageInner />
    </FormProvider>
  );
}

function NewDeclarationPageInner() {
  const [current, setCurrent] = useState(1);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {/* ===== AI Upload widget — auto-fill form via documents ===== */}
      <AiUpload />

      {/* ===== Declaration info header ===== */}
      <div className="rounded-xl bg-white p-4 shadow-sm md:p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-lg bg-cargo-blue/10 text-cargo-blue">
              📝
            </div>
            <div>
              <p className="text-[13px] text-slate-500">Deklaratsiya ma‘lumotlari</p>
              <p className="font-semibold text-cargo-blue">AT20260229871</p>
            </div>
          </div>

          <div className="mx-auto flex flex-col items-center">
            <span className="mb-1 text-[13px] font-semibold text-slate-600">Transport turi</span>
            <Select defaultValue="30">
              <SelectTrigger className="w-[280px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TRANSPORT_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.value} - {t.emoji} {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-[13px] text-slate-500">Partiya 1: </span>
              <span className="font-semibold text-slate-700">03002/03.04.2026/0045047</span>
            </div>
            <button className="grid size-8 place-items-center rounded-md text-slate-400 hover:bg-slate-100">
              <MoreHorizontal className="size-5" />
            </button>
            <button className="grid size-8 place-items-center rounded-md text-slate-400 hover:bg-slate-100">
              <ChevronDown className="size-5" />
            </button>
          </div>
        </div>
      </div>

      {/* ===== Stepper ===== */}
      <div className="rounded-xl bg-white p-5 shadow-sm md:p-7">
        <Stepper steps={STEPS} current={current} onSelect={setCurrent} />
      </div>

      {/* ===== Active step ===== */}
      <div className="rounded-xl bg-white p-5 shadow-sm md:p-7">
        <AnimatePresence mode="wait">
          <motion.div
            key={current}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
          >
            {renderStep(current)}
          </motion.div>
        </AnimatePresence>

        {/* nav arrows */}
        <div className="mt-8 flex items-center justify-end gap-3">
          <RoundBtn variant="ghost">
            <Clapperboard className="size-5" />
          </RoundBtn>
          <RoundBtn variant="ghost">
            <HelpCircle className="size-5" />
          </RoundBtn>
          <RoundBtn onClick={() => setCurrent((c) => Math.max(1, c - 1))} disabled={current === 1}>
            <ArrowLeft className="size-5" />
          </RoundBtn>
          <RoundBtn
            onClick={() => setCurrent((c) => Math.min(STEPS.length, c + 1))}
            disabled={current === STEPS.length}
          >
            <ArrowRight className="size-5" />
          </RoundBtn>
        </div>
      </div>

      {/* ===== Telegram tasdiqlash (jarayon oxiri) ===== */}
      <TelegramConfirm />

      {/* floating search */}
      <button className="fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-md bg-cargo-yellow px-5 py-3 font-semibold text-slate-900 shadow-lg transition hover:brightness-105">
        <Search className="size-5" />
        QIDIRISH
      </button>
    </div>
  );
}

function RoundBtn({
  children,
  onClick,
  disabled,
  variant = "solid",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "solid" | "ghost";
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "grid size-11 place-items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-40",
        variant === "solid"
          ? "bg-cargo-blue text-white shadow-md hover:bg-cargo-blue-600"
          : "border border-cargo-blue/30 text-cargo-blue hover:bg-cargo-blue/10",
      )}
    >
      {children}
    </button>
  );
}
