"use client";

import { FileText, Download, Printer, QrCode, CheckCircle2, Clock } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { GEN_DOCS } from "@/lib/options";
import { cn } from "@/lib/utils";

export function Step5Documents() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="space-y-3">
        {GEN_DOCS.map((doc, i) => {
          const ready = doc.status === "ready";
          return (
            <motion.div
              key={doc.code}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.06 }}
              className="flex items-center gap-4 rounded-lg border border-slate-200 p-4"
            >
              <div className="grid size-11 place-items-center rounded-lg bg-cargo-blue/10 text-cargo-blue">
                <FileText className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-slate-700">{doc.title}</p>
                <span
                  className={cn(
                    "mt-0.5 inline-flex items-center gap-1 text-[12.5px]",
                    ready ? "text-cargo-green" : "text-cargo-yellow",
                  )}
                >
                  {ready ? <CheckCircle2 className="size-3.5" /> : <Clock className="size-3.5" />}
                  {ready ? "Tayyor" : "Kutilmoqda"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" className="gap-1.5" disabled={!ready}>
                  <Printer className="size-4" /> Chop etish
                </Button>
                <Button size="sm" className="gap-1.5 bg-cargo-blue hover:bg-cargo-blue-600" disabled={!ready}>
                  <Download className="size-4" /> Yuklab olish
                </Button>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* QR + summary */}
      <div className="space-y-4">
        <div className="flex flex-col items-center rounded-lg border border-slate-200 p-5">
          <div className="grid size-40 place-items-center rounded-lg bg-slate-50 text-slate-300">
            <QrCode className="size-28" strokeWidth={1} />
          </div>
          <p className="mt-3 text-center text-[13px] text-slate-500">
            Deklaratsiyani tekshirish uchun
            <br />
            QR-kodni skanerlang
          </p>
          <p className="mt-1 font-semibold text-cargo-blue">AT20260229871</p>
        </div>
        <Button className="w-full gap-2 bg-cargo-green py-6 text-base hover:bg-cargo-green/90">
          <CheckCircle2 className="size-5" /> Deklaratsiyani yuborish
        </Button>
      </div>
    </div>
  );
}
