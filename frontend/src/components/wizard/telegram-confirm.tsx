"use client";

import { useCallback, useRef, useState } from "react";
import { Send, CheckCircle2, RotateCcw, Loader2, XCircle } from "lucide-react";
import {
  sendTelegramConfirmation,
  getTelegramStatus,
  type TelegramStatus,
} from "@/lib/api";
import { useFormStore } from "@/lib/form-store";

type UiState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "waiting" }
  | { kind: "confirmed" }
  | { kind: "rejected" }
  | { kind: "timeout" }
  | { kind: "error"; message: string };

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 180_000; // 3 daqiqa

export function TelegramConfirm() {
  const { state } = useFormStore();
  const [ui, setUi] = useState<UiState>({ kind: "idle" });
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const start = useCallback(async () => {
    stopPolling();
    setUi({ kind: "sending" });
    try {
      const { token } = await sendTelegramConfirmation(state.fields, state.goods);
      setUi({ kind: "waiting" });

      const startedAt = Date.now();
      pollRef.current = setInterval(async () => {
        try {
          const status: TelegramStatus = await getTelegramStatus(token);
          if (status === "confirmed") {
            stopPolling();
            setUi({ kind: "confirmed" });
          } else if (status === "rejected") {
            stopPolling();
            setUi({ kind: "rejected" });
          } else if (Date.now() - startedAt > POLL_TIMEOUT_MS) {
            stopPolling();
            setUi({ kind: "timeout" });
          }
          // pending / unknown — kutishda davom etamiz
        } catch {
          // tarmoq xatosi — keyingi urinishda qayta sinaymiz
        }
      }, POLL_INTERVAL_MS);
    } catch (err) {
      setUi({ kind: "error", message: (err as Error).message });
    }
  }, [state.fields, state.goods, stopPolling]);

  const filledCount = Object.values(state.fields).filter(
    (v) => v !== null && v !== "" && v !== undefined,
  ).length;

  return (
    <div className="rounded-xl bg-white p-5 shadow-sm md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-semibold text-slate-800">Telegram orqali tasdiqlash</h3>
          <p className="text-[13px] text-slate-500">
            Barcha ma'lumotlar <b>@unbrackX</b> ga yuboriladi — u tasdiqlaydi yoki rad etadi.
          </p>
        </div>

        {(ui.kind === "idle" ||
          ui.kind === "error" ||
          ui.kind === "timeout" ||
          ui.kind === "rejected" ||
          ui.kind === "confirmed") && (
          <button
            onClick={start}
            className="inline-flex items-center gap-2 rounded-lg bg-cargo-blue px-5 py-2.5 font-semibold text-white shadow-sm transition hover:bg-cargo-blue-600"
          >
            <Send className="size-4" />
            {ui.kind === "idle" ? "Tasdiqlashga yuborish" : "Qayta yuborish"}
            <span className="ml-1 rounded-full bg-white/20 px-2 text-xs">{filledCount} maydon</span>
          </button>
        )}
      </div>

      {/* Holat */}
      {ui.kind !== "idle" && (
        <div className="mt-4">
          {ui.kind === "sending" && (
            <Banner tone="info" icon={<Loader2 className="size-5 animate-spin" />}>
              Yuborilmoqda...
            </Banner>
          )}
          {ui.kind === "waiting" && (
            <Banner tone="info" icon={<Loader2 className="size-5 animate-spin" />}>
              ⏳ Telegram'da tasdiq kutilmoqda... (@unbrackX javobini kuting)
            </Banner>
          )}
          {ui.kind === "confirmed" && (
            <Banner tone="success" icon={<CheckCircle2 className="size-5" />}>
              ✅ Yuborildi — success! Deklaratsiya tasdiqlandi.
            </Banner>
          )}
          {ui.kind === "rejected" && (
            <Banner tone="warn" icon={<RotateCcw className="size-5" />}>
              ↩️ Qaytarildi — @unbrackX rad etdi.
            </Banner>
          )}
          {ui.kind === "timeout" && (
            <Banner tone="warn" icon={<XCircle className="size-5" />}>
              ⌛ Javob kelmadi (vaqt tugadi). Qayta yuborishingiz mumkin.
            </Banner>
          )}
          {ui.kind === "error" && (
            <Banner tone="error" icon={<XCircle className="size-5" />}>
              Xato: {ui.message}
            </Banner>
          )}
        </div>
      )}
    </div>
  );
}

function Banner({
  tone,
  icon,
  children,
}: {
  tone: "info" | "success" | "warn" | "error";
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const cls = {
    info: "bg-cargo-blue/5 text-cargo-blue",
    success: "bg-emerald-50 text-emerald-700",
    warn: "bg-amber-50 text-amber-700",
    error: "bg-red-50 text-red-700",
  }[tone];
  return (
    <div className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium ${cls}`}>
      {icon}
      <span>{children}</span>
    </div>
  );
}
