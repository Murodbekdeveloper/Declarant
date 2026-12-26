"use client";

import Link from "next/link";
import { useT } from "@/i18n/i18n-provider";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Send, CheckCircle2, RotateCcw, Loader2, XCircle, ExternalLink } from "lucide-react";
import {
  getTelegramInfo,
  getTelegramStatus,
  notifyDeclarationsChanged,
  sendTelegramConfirmation,
  type TelegramInfo,
} from "@/lib/api";
import { isFormEmpty, toPayload, useFormStore } from "@/lib/form-store";
import { useDraftSync } from "@/components/wizard/draft-sync";
import { categoryForFields } from "@/lib/categories";

type UiState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "waiting" }
  | { kind: "confirmed" }
  | { kind: "rejected" }
  | { kind: "timeout" }
  | { kind: "error"; message: string };

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 180_000; // 3 daqiqa — keyin "javob kelmadi" (holat sahifada yangilanib turadi)

type SubmitValue = {
  ui: UiState;
  info: TelegramInfo | null;
  canSend: boolean;
  disabledReason: string | null;
  submit: () => Promise<void>;
};

const SubmitContext = createContext<SubmitValue | null>(null);

/** Telegram orqali yuborish holati — Telegram bloki va 5-qadamdagi tugma uchun umumiy. */
export function TelegramSubmitProvider({ children }: { children: React.ReactNode }) {
  const { state, setDeclaration } = useFormStore();
  const { saveNow, ensureDraft, readOnly, loading } = useDraftSync();
  const [ui, setUi] = useState<UiState>({ kind: "idle" });
  const [info, setInfo] = useState<TelegramInfo | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const declRef = useRef(state.declaration);
  useEffect(() => {
    declRef.current = state.declaration;
  }, [state.declaration]);

  useEffect(() => {
    getTelegramInfo()
      .then(setInfo)
      .catch(() => setInfo({ configured: false, approver: "" }));
  }, []);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);
  useEffect(() => stopPolling, [stopPolling]);

  const poll = useCallback(
    (token: string) => {
      stopPolling();
      const startedAt = Date.now();
      pollRef.current = setInterval(async () => {
        try {
          const status = await getTelegramStatus(token);
          const d = declRef.current;
          if (status === "confirmed" || status === "rejected") {
            stopPolling();
            setUi({ kind: status });
            if (d) setDeclaration({ ...d, status: status === "confirmed" ? "CONFIRMED" : "REJECTED" });
            notifyDeclarationsChanged();
          } else if (Date.now() - startedAt > POLL_TIMEOUT_MS) {
            stopPolling();
            setUi({ kind: "timeout" });
          }
        } catch {
          // tarmoq xatosi — keyingi urinishda qayta so'raymiz
        }
      }, POLL_INTERVAL_MS);
    },
    [setDeclaration, stopPolling],
  );

  // Ochilgan deklaratsiya allaqachon tasdiq kutayotgan bo'lsa — holatini kuzatamiz
  const pendingToken =
    state.declaration?.status === "PENDING_CONFIRMATION" ? state.declaration.telegram_token ?? null : null;
  useEffect(() => {
    if (!pendingToken || pollRef.current) return;
    poll(pendingToken);
  }, [pendingToken, poll]);

  const empty = isFormEmpty(state);
  const status = state.declaration?.status;
  const disabledReason = loading
    ? "Yuklanmoqda..."
    : info && !info.configured
      ? "Telegram sozlanmagan (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID)"
      : empty
        ? "Avval formani to‘ldiring"
        : readOnly
          ? status === "CONFIRMED"
            ? "Deklaratsiya tasdiqlangan"
            : "Deklaratsiya tasdiqqa yuborilgan"
          : null;

  const submit = useCallback(async () => {
    if (disabledReason) return;
    stopPolling();
    setUi({ kind: "sending" });
    try {
      await saveNow();
      const id = await ensureDraft();
      const { form_fields, goods } = toPayload(state);
      const res = await sendTelegramConfirmation(form_fields, goods, id);
      setDeclaration({
        id: res.declaration_id,
        number: res.declaration_number,
        status: "PENDING_CONFIRMATION",
        telegram_token: res.token,
      });
      notifyDeclarationsChanged();
      setUi({ kind: "waiting" });
      poll(res.token);
    } catch (err) {
      setUi({ kind: "error", message: (err as Error).message });
    }
  }, [disabledReason, stopPolling, saveNow, ensureDraft, state, setDeclaration, poll]);

  const value = useMemo<SubmitValue>(
    () => ({ ui, info, canSend: !disabledReason, disabledReason, submit }),
    [ui, info, disabledReason, submit],
  );
  return <SubmitContext.Provider value={value}>{children}</SubmitContext.Provider>;
}

export function useTelegramSubmit(): SubmitValue {
  const ctx = useContext(SubmitContext);
  if (!ctx) throw new Error("useTelegramSubmit must be used inside <TelegramSubmitProvider>");
  return ctx;
}

export function TelegramConfirm() {
  const { state, filledCount } = useFormStore();
  const { ui, info, canSend, disabledReason, submit } = useTelegramSubmit();
  const t = useT();
  const who = info?.approver || t("tasdiqlovchi");
  const decl = state.declaration;
  const status = decl?.status;
  const sentHref = `/declarations/sent/${categoryForFields(state.fields)}`;

  // Sahifa qayta ochilganda ham holat ko'rinsin
  const shown: UiState =
    ui.kind !== "idle"
      ? ui
      : status === "PENDING_CONFIRMATION"
        ? { kind: "waiting" }
        : status === "CONFIRMED"
          ? { kind: "confirmed" }
          : status === "REJECTED"
            ? { kind: "rejected" }
            : ui;

  const showButton = shown.kind !== "sending" && shown.kind !== "waiting" && shown.kind !== "confirmed";

  return (
    <div className="rounded-xl bg-white p-5 shadow-sm md:p-6" data-testid="telegram-block">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-semibold text-slate-800">{t("Telegram orqali tasdiqlash")}</h3>
          <p className="text-[13px] text-slate-500">
            {t("Barcha ma'lumotlar {who} ga yuboriladi — u tasdiqlaydi yoki rad etadi.", { who })}
          </p>
        </div>

        {showButton && (
          <div className="flex flex-col items-end gap-1">
            <button
              onClick={() => void submit()}
              disabled={!canSend}
              data-testid="telegram-send"
              className="inline-flex items-center gap-2 rounded-lg bg-cargo-blue px-5 py-2.5 font-semibold text-white shadow-sm transition hover:bg-cargo-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="size-4" />
              {shown.kind === "idle" ? t("Tasdiqlashga yuborish") : t("Qayta yuborish")}
              <span className="ml-1 rounded-full bg-white/20 px-2 text-xs">
                {filledCount} {t("maydon")}
              </span>
            </button>
            {disabledReason && <span className="text-[12px] text-slate-400">{t(disabledReason)}</span>}
          </div>
        )}
      </div>

      {shown.kind !== "idle" && (
        <div className="mt-4 space-y-2">
          {shown.kind === "sending" && (
            <Banner tone="info" icon={<Loader2 className="size-5 animate-spin" />}>
              {t("Yuborilmoqda...")}
            </Banner>
          )}
          {shown.kind === "waiting" && (
            <Banner tone="info" icon={<Loader2 className="size-5 animate-spin" />}>
              ⏳ {t("Telegram'da tasdiq kutilmoqda... ({who} javobini kuting)", { who })}
            </Banner>
          )}
          {shown.kind === "confirmed" && (
            <Banner tone="success" icon={<CheckCircle2 className="size-5" />}>
              ✅ {t("Yuborildi — success! Deklaratsiya tasdiqlandi.")}
            </Banner>
          )}
          {shown.kind === "rejected" && (
            <Banner tone="warn" icon={<RotateCcw className="size-5" />}>
              ↩️ {t("Qaytarildi — {who} rad etdi.", { who })} {t("Tuzatib, qayta yuborishingiz mumkin.")}
            </Banner>
          )}
          {shown.kind === "timeout" && (
            <Banner tone="warn" icon={<XCircle className="size-5" />}>
              ⌛ {t("Javob hali kelmadi. Holatini «Yuborilgan deklaratsiyalar» bo‘limida kuzatishingiz mumkin.")}
            </Banner>
          )}
          {shown.kind === "error" && (
            <Banner tone="error" icon={<XCircle className="size-5" />}>
              {t("Xato")}: {t(shown.message)}
            </Banner>
          )}
          {decl && status !== "DRAFT" && (
            <p className="flex flex-wrap items-center gap-2 text-[13px] text-slate-500">
              {t("Deklaratsiya raqami")}: <b className="text-cargo-blue">{decl.number}</b>
              <Link href={sentHref} className="inline-flex items-center gap-1 text-cargo-blue hover:underline">
                {t("Yuborilgan deklaratsiyalar")} <ExternalLink className="size-3.5" />
              </Link>
            </p>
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
