"use client";

import { useT } from "@/i18n/i18n-provider";
import { Suspense, useCallback, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { MoreHorizontal, ChevronDown, ArrowLeft, ArrowRight, HelpCircle, Search, Loader2, Save, FilePlus2, Printer, Eraser } from "lucide-react";
import { Stepper, type Step } from "@/components/wizard/stepper";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TRANSPORT_TYPES } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Step1General } from "@/components/wizard/steps/step1-general";
import { Step2Transport } from "@/components/wizard/steps/step2-transport";
import { Step3Cargo } from "@/components/wizard/steps/step3-cargo";
import { Step4Guarantee } from "@/components/wizard/steps/step4-guarantee";
import { Step5Documents } from "@/components/wizard/steps/step5-documents";
import { AiUpload } from "@/components/wizard/ai-upload";
import { TelegramConfirm, TelegramSubmitProvider } from "@/components/wizard/telegram-confirm";
import { DraftSyncProvider, useDraftSync } from "@/components/wizard/draft-sync";
import { FormProvider, useFormStore, useFormField } from "@/lib/form-store";
import { Input } from "@/components/ui/input";

const STEPS: Step[] = [
  { id: 1, label: "Umumiy ma‘lumotlar" },
  { id: 2, label: "Transport to‘g‘risida ma‘lumot" },
  { id: 3, label: "Yuk to‘g‘risida ma‘lumot" },
  { id: 4, label: "Kafolat va yig‘imlar" },
  { id: 5, label: "Hujjatlarni generatsiyalash" },
];

function renderStep(id: number, goTo: (n: number) => void) {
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
      return <Step5Documents goTo={goTo} />;
    default:
      return null;
  }
}

/** Deklaratsiya yaratish / tahrirlash wizard'i (AI yuklash + 5 qadam + Telegram tasdiq). */
export function DeclarationWizard() {
  return (
    <Suspense fallback={<div className="grid h-40 place-items-center text-slate-400"><Loader2 className="size-6 animate-spin" /></div>}>
      <DeclarationWizardRoot />
    </Suspense>
  );
}

function DeclarationWizardRoot() {
  const params = useSearchParams();
  const id = params.get("id");
  // `key` — boshqa qoralamaga o'tilganda forma to'liq yangilanadi
  return (
    <FormProvider key={id ?? "new"}>
      <DraftSyncShell initialId={id} />
    </FormProvider>
  );
}

function DraftSyncShell({ initialId }: { initialId: string | null }) {
  const router = useRouter();
  const onCreated = useCallback(
    (newId: string) => {
      // Sahifani qayta yuklamasdan URL'ga id yozamiz
      window.history.replaceState(null, "", `/declarations/create?id=${newId}`);
      void router;
    },
    [router],
  );
  return (
    <DraftSyncProvider initialId={initialId} onCreated={onCreated}>
      <TelegramSubmitProvider>
        <WizardInner />
      </TelegramSubmitProvider>
    </DraftSyncProvider>
  );
}

function WizardInner() {
  const [current, setCurrent] = useState(1);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const t = useT();
  const { state, filledCount } = useFormStore();
  const { loading, loadError, saveState, saveError, lastSavedAt, readOnly, saveNow } = useDraftSync();
  const decl = state.declaration;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {/* ===== AI Upload widget — auto-fill form via documents ===== */}
      {!readOnly && <AiUpload />}

      {loadError && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-[13.5px] text-red-700">
          {t("Qoralamani yuklab bo‘lmadi")}: {loadError}
        </p>
      )}

      {/* ===== Declaration info header ===== */}
      <div className="rounded-xl bg-white p-4 shadow-sm md:p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-lg bg-cargo-blue/10 text-cargo-blue">📝</div>
            <div>
              <p className="text-[13px] text-slate-500">{t("Deklaratsiya ma‘lumotlari")}</p>
              <p className="font-semibold text-cargo-blue" data-testid="header-number">
                {decl?.number ?? t("Yangi (raqam saqlanganda beriladi)")}
              </p>
              {decl && <StatusLine status={decl.status} />}
            </div>
          </div>

          <TransportSelect />

          <div className="ml-auto flex items-center gap-2">
            <SaveIndicator state={saveState} error={saveError} at={lastSavedAt} />
            <div className="relative">
              <button
                type="button"
                aria-label={t("Amallar")}
                aria-expanded={menuOpen}
                data-testid="header-menu"
                onClick={() => setMenuOpen((o) => !o)}
                className="grid size-8 place-items-center rounded-md text-slate-400 hover:bg-slate-100"
              >
                <MoreHorizontal className="size-5" />
              </button>
              {menuOpen && (
              <div className="absolute right-0 z-40 mt-1 w-56 space-y-0.5 rounded-lg bg-white p-1 shadow-lg ring-1 ring-slate-200" onClick={() => setMenuOpen(false)}>
                <MenuItem icon={<FilePlus2 className="size-4" />} onClick={() => (window.location.href = "/declarations/create")}>
                  {t("Yangi deklaratsiya")}
                </MenuItem>
                <MenuItem icon={<Save className="size-4" />} onClick={() => void saveNow()} disabled={readOnly}>
                  {t("Hozir saqlash")}
                </MenuItem>
                <MenuItem icon={<Printer className="size-4" />} onClick={() => decl && window.open(`/print/declarations/${decl.id}`, "_blank")} disabled={!decl}>
                  {t("Chop etish")}
                </MenuItem>
                <ClearFormItem disabled={readOnly} />
              </div>
              )}
            </div>
            <button
              type="button"
              aria-expanded={detailsOpen}
              aria-label={t("Tafsilotlarni yig‘ish")}
              onClick={() => setDetailsOpen((o) => !o)}
              className="grid size-8 place-items-center rounded-md text-slate-400 hover:bg-slate-100"
            >
              <ChevronDown className={cn("size-5 transition-transform", !detailsOpen && "-rotate-90")} />
            </button>
          </div>
        </div>
        {detailsOpen && (
          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-slate-100 pt-3 text-[13px] text-slate-500">
            <span>
              {t("To‘ldirilgan maydonlar")}: <b className="text-slate-700">{filledCount}</b>
            </span>
            <span>
              {t("Tovarlar")}: <b className="text-slate-700">{state.goods.length}</b>
            </span>
            <span>
              {t("Qo‘shimcha hujjatlar")}: <b className="text-slate-700">{state.docs.length}</b>
            </span>
            {decl?.number && (
              <span>
                {t("Raqam")}: <b className="font-mono text-slate-700">{decl.number}</b>
              </span>
            )}
          </div>
        )}
      </div>

      {/* ===== Stepper ===== */}
      <div className="rounded-xl bg-white p-5 shadow-sm md:p-7">
        <Stepper steps={STEPS} current={current} onSelect={setCurrent} />
      </div>

      {/* ===== Active step ===== */}
      <div className="rounded-xl bg-white p-5 shadow-sm md:p-7">
        {loading ? (
          <div className="grid h-40 place-items-center text-slate-400">
            <Loader2 className="size-6 animate-spin" />
          </div>
        ) : (
          <>
            {readOnly && (
              <p className="mb-5 rounded-lg bg-slate-50 px-4 py-2.5 text-[13px] text-slate-600">
                {t("Bu deklaratsiya yuborilgan — faqat ko‘rish mumkin.")}
              </p>
            )}
            <AnimatePresence mode="wait">
              <motion.div
                key={current}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25 }}
              >
                {renderStep(current, setCurrent)}
              </motion.div>
            </AnimatePresence>
          </>
        )}

        {/* nav arrows */}
        <div className="mt-8 flex items-center justify-end gap-3">
          <RoundBtn variant="ghost" onClick={() => setHelpOpen(true)} label={t("Yordam")}>
            <HelpCircle className="size-5" />
          </RoundBtn>
          <RoundBtn onClick={() => setCurrent((c) => Math.max(1, c - 1))} disabled={current === 1} label={t("Oldingi qadam")}>
            <ArrowLeft className="size-5" />
          </RoundBtn>
          <RoundBtn onClick={() => setCurrent((c) => Math.min(STEPS.length, c + 1))} disabled={current === STEPS.length} label={t("Keyingi qadam")}>
            <ArrowRight className="size-5" />
          </RoundBtn>
        </div>
      </div>

      {/* ===== Telegram tasdiqlash (jarayon oxiri) ===== */}
      <TelegramConfirm />

      {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
      {searchOpen && <SearchModal onClose={() => setSearchOpen(false)} onGo={(n) => (setCurrent(n), setSearchOpen(false))} />}

      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        className="fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-md bg-cargo-yellow px-5 py-3 font-semibold text-slate-900 shadow-lg transition hover:brightness-105"
      >
        <Search className="size-5" />
        {t("QIDIRISH")}
      </button>
    </div>
  );
}

function StatusLine({ status }: { status: string }) {
  const t = useT();
  const map: Record<string, string> = {
    DRAFT: "Qoralama",
    PENDING_CONFIRMATION: "Tasdiq kutilmoqda",
    CONFIRMED: "Tasdiqlangan",
    REJECTED: "Rad etilgan — tahrirlab qayta yuboring",
  };
  return <p className="text-[12px] text-slate-500">{t(map[status] ?? status)}</p>;
}

function SaveIndicator({ state, error, at }: { state: string; error: string | null; at: Date | null }) {
  const t = useT();
  if (state === "saving")
    return (
      <span className="flex items-center gap-1 text-[12px] text-slate-400">
        <Loader2 className="size-3.5 animate-spin" /> {t("Saqlanmoqda...")}
      </span>
    );
  if (state === "error")
    return (
      <span className="max-w-[220px] truncate text-[12px] text-red-600" title={error ?? ""}>
        {t("Saqlanmadi")}
      </span>
    );
  if (state === "saved" && at)
    return (
      <span className="text-[12px] text-emerald-600">
        ✓ {t("Saqlandi")} {at.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}
      </span>
    );
  return null;
}

/** Transport turi — formadagi `transport_type` bilan bog'langan. */
function TransportSelect() {
  const t = useT();
  const { value, setValue } = useFormField("transport_type");
  const { readOnly } = useDraftSync();
  return (
    <div className="mx-auto flex flex-col items-center">
      <span className="mb-1 text-[13px] font-semibold text-slate-600">{t("Transport turi")}</span>
      <Select
        value={value || null}
        onValueChange={(v) => setValue((v as string | null) ?? "")}
        disabled={readOnly}
        items={TRANSPORT_TYPES.map((tt) => ({ value: tt.value, label: `${tt.emoji} ${t(tt.label)}` }))}
      >
        <SelectTrigger className="w-[280px]" data-testid="header-transport">
          <SelectValue placeholder={t("Tanlang")} />
        </SelectTrigger>
        <SelectContent>
          {TRANSPORT_TYPES.map((tt) => (
            <SelectItem key={tt.value} value={tt.value}>
              {tt.emoji} {t(tt.label)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function MenuItem({
  icon,
  children,
  onClick,
  disabled,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-[13.5px] text-slate-700 hover:bg-slate-100 disabled:opacity-40"
    >
      {icon}
      {children}
    </button>
  );
}

/** "Formani tozalash" — tasdiq so'raydi; forma va qoralama yangi holatga qaytadi. */
function ClearFormItem({ disabled }: { disabled: boolean }) {
  const t = useT();
  const { reset } = useFormStore();
  return (
    <MenuItem
      icon={<Eraser className="size-4" />}
      disabled={disabled}
      onClick={() => {
        if (!window.confirm(t("Formani tozalaysizmi? Saqlanmagan o‘zgarishlar yo‘qoladi (serverdagi qoralama o‘chmaydi)."))) return;
        reset();
        window.location.href = "/declarations/create";
      }}
    >
      {t("Formani tozalash")}
    </MenuItem>
  );
}

function RoundBtn({
  children,
  onClick,
  disabled,
  variant = "solid",
  label,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "solid" | "ghost";
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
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

const HELP_ITEMS: [string, string][] = [
  ["Qoralama", "Ma’lumotlar har bir o‘zgarishdan keyin avtomatik saqlanadi. Birinchi saqlashda deklaratsiyaga raqam beriladi."],
  ["AI yuklash", "Hujjatlarni (CMR, invoys, pasport va h.k.) yuklasangiz, AI maydonlarni o‘zi to‘ldiradi. Hammasini qayta tekshiring."],
  ["Tovarlar", "Tovarni TIF TN kodi bo‘yicha qidirib, «Tovarni qo‘shish» tugmasi bilan qo‘shing. Jadvaldagi qalam — tahrirlash, savat — o‘chirish."],
  ["Telegram", "«Tasdiqlashga yuborish» — deklaratsiya tasdiqlovchiga yuboriladi. Javob «Yuborilgan deklaratsiyalar» bo‘limida ko‘rinadi."],
  ["Yig‘imlar", "Yig‘imlar taxminiy hisoblanadi (tovar qiymati × kurs). Rasmiy summa bojxonada aniqlanadi."],
];

function HelpModal({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4" onClick={onClose}>
      <div className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-800">{t("Yordam")}</h2>
          <button onClick={onClose} className="rounded px-2 py-1 text-slate-500 hover:bg-slate-100" aria-label={t("Yopish")}>
            ✕
          </button>
        </div>
        <dl className="space-y-4 text-[13.5px]">
          {HELP_ITEMS.map(([k, v]) => (
            <div key={k}>
              <dt className="font-semibold text-cargo-blue">{t(k)}</dt>
              <dd className="mt-0.5 text-slate-600">{t(v)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

/** QIDIRISH — joriy deklaratsiya maydonlari bo'yicha qidiruv va qadamga o'tish. */
function SearchModal({ onClose, onGo }: { onClose: () => void; onGo: (step: number) => void }) {
  const t = useT();
  const { state } = useFormStore();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const hits = needle
    ? Object.entries(state.fields)
        .filter(([k, v]) => v !== null && v !== "" && (k.toLowerCase().includes(needle) || String(v).toLowerCase().includes(needle)))
        .slice(0, 12)
        .map(([k, v]) => ({ k, v: String(v) }))
    : [];
  return (
    <div className="fixed inset-0 z-50 grid place-items-start justify-items-center bg-slate-900/30 p-4 pt-24" onClick={onClose}>
      <div className="w-full max-w-lg rounded-xl bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <Input autoFocus placeholder={t("Maydon yoki qiymat bo‘yicha qidiring")} value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="mt-3 max-h-80 space-y-1 overflow-y-auto text-[13px]">
          {needle && hits.length === 0 && <li className="px-2 py-2 text-slate-400">{t("Ma’lumot topilmadi")}</li>}
          {hits.map((h) => (
            <li key={h.k}>
              <button type="button" className="flex w-full justify-between rounded px-2 py-1.5 text-left hover:bg-slate-100" onClick={() => onGo(stepOf(h.k))}>
                <span className="text-slate-500">{h.k}</span>
                <span className="max-w-[60%] truncate font-medium text-slate-700">{h.v}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11.5px] text-slate-400">{t("Natijani bosing — tegishli qadamga o‘tiladi.")}</p>
      </div>
    </div>
  );
}

function stepOf(key: string): number {
  if (key.startsWith("carrier") || key.startsWith("transport") || key.startsWith("driver") || key.startsWith("broker")) return 2;
  if (key.startsWith("cargo_docs")) return 3;
  if (key.startsWith("guarantee")) return 4;
  return 1;
}
