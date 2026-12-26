"use client";

import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { motion } from "framer-motion";
import {
  FileText,
  Download,
  Printer,
  QrCode,
  CheckCircle2,
  Clock,
  AlertCircle,
  Paperclip,
  Send,
  Loader2,
} from "lucide-react";
import { useT } from "@/i18n/i18n-provider";
import { Button } from "@/components/ui/button";
import { useFormStore, toPayload } from "@/lib/form-store";
import { useDraftSync } from "@/components/wizard/draft-sync";
import { useTelegramSubmit } from "@/components/wizard/telegram-confirm";
import { REQUIRED_FIELDS } from "@/lib/declaration-view";
import { attachmentUrl } from "@/lib/api";
import { COUNTRIES_ORIGIN, UNITS, currencyCode, optionLabel } from "@/lib/options";
import { cn } from "@/lib/utils";

const printPath = (id: string) => `/print/declarations/${id}`;

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

type DocItem = {
  key: string;
  title: string;
  ready: boolean;
  hint?: string;
  onPrint?: () => void;
  onDownload?: () => void;
  href?: string;
};

export function Step5Documents({ goTo }: { goTo: (step: number) => void }) {
  const t = useT();
  const { state, getField } = useFormStore();
  const { ensureDraft, saveNow } = useDraftSync();
  const { ui, canSend, disabledReason, submit } = useTelegramSubmit();
  const [qr, setQr] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const decl = state.declaration;
  const number = decl?.number ?? t("raqam saqlangandan keyin beriladi");

  const missing = REQUIRED_FIELDS.filter((f) => !getField(f.key).trim());
  const noGoods = state.goods.length === 0;
  const complete = missing.length === 0 && !noGoods;

  // QR — chop etish sahifasiga havola
  useEffect(() => {
    if (!decl?.id) return;
    let alive = true;
    QRCode.toDataURL(`${window.location.origin}${printPath(decl.id)}`, { margin: 1, width: 320 })
      .then((url) => alive && setQr(url))
      .catch(() => alive && setQr(null));
    return () => {
      alive = false;
    };
  }, [decl?.id]);

  async function openPrint() {
    // Popup bloklanmasligi uchun oynani darhol ochamiz, manzilni saqlashdan keyin beramiz
    const w = window.open("", "_blank");
    setOpening(true);
    try {
      await saveNow();
      const id = await ensureDraft();
      if (w) w.location.href = printPath(id);
      else window.location.href = printPath(id);
    } catch {
      w?.close();
    } finally {
      setOpening(false);
    }
  }

  const fileBase = decl?.number ?? "deklaratsiya";

  const docs: DocItem[] = useMemo(() => {
    const list: DocItem[] = [
      {
        key: "AT",
        title: `${t("Tranzit deklaratsiyasi")} (${number})`,
        ready: complete,
        hint: complete ? undefined : t("Asosiy maydonlar to‘ldirilmagan"),
        onPrint: () => void openPrint(),
        onDownload: () =>
          download(
            `${fileBase}.json`,
            JSON.stringify({ number: decl?.number ?? null, status: decl?.status ?? null, ...toPayload(state) }, null, 2),
            "application/json",
          ),
      },
      {
        key: "GOODS",
        title: t("Tovarlar ro‘yxati ({n} ta)", { n: state.goods.length }),
        ready: !noGoods,
        hint: noGoods ? t("Tovar qo‘shilmagan") : undefined,
        onPrint: () => void openPrint(),
        onDownload: () => {
          const head = ["№", "TIF TN", "Nomi", "Brend/model", "Mamlakat", "Miqdor", "Birlik", "Brutto", "Netto", "Qiymat", "Valyuta"];
          const rows = state.goods.map((g, i) => [
            i + 1,
            g.hs_code,
            g.name,
            g.brand_model,
            optionLabel(COUNTRIES_ORIGIN, g.country_origin),
            g.quantity,
            optionLabel(UNITS, g.unit),
            g.gross_weight,
            g.net_weight,
            g.invoice_value,
            currencyCode(g.currency),
          ]);
          const csv = [head, ...rows].map((r) => r.map(csvCell).join(";")).join("\r\n");
          download(`${fileBase}-tovarlar.csv`, "\uFEFF" + csv, "text/csv;charset=utf-8");
        },
      },
      {
        key: "QR",
        title: t("QR-kodli kuzatuv varaqasi"),
        ready: !!decl?.id,
        hint: decl?.id ? undefined : t("Deklaratsiya hali saqlanmagan"),
        onPrint: () => void openPrint(),
      },
    ];
    for (const d of state.docs) {
      if (!d.attachment_id) continue;
      list.push({
        key: d.id,
        title: `${t(d.type_label ?? d.type)}${d.number ? ` № ${d.number}` : ""} — ${d.file_name}`,
        ready: true,
        href: attachmentUrl(d.attachment_id),
      });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- openPrint har renderda yangi, lekin bir xil ish qiladi
  }, [state, complete, noGoods, number, decl, t, fileBase]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="space-y-4">
        {/* Tekshiruv ro'yxati */}
        {!complete && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4" data-testid="missing-list">
            <p className="mb-2 flex items-center gap-2 text-[13.5px] font-semibold text-amber-800">
              <AlertCircle className="size-4" /> {t("To‘ldirilmagan asosiy maydonlar")}
            </p>
            <ul className="flex flex-wrap gap-2">
              {missing.map((f) => (
                <li key={f.key}>
                  <button
                    type="button"
                    onClick={() => goTo(f.step)}
                    className="rounded-full bg-white px-3 py-1 text-[12.5px] text-amber-800 ring-1 ring-amber-200 transition hover:bg-amber-100"
                  >
                    {t(f.label)} · {f.step}-{t("qadam")}
                  </button>
                </li>
              ))}
              {noGoods && (
                <li>
                  <button
                    type="button"
                    onClick={() => goTo(3)}
                    className="rounded-full bg-white px-3 py-1 text-[12.5px] text-amber-800 ring-1 ring-amber-200 transition hover:bg-amber-100"
                  >
                    {t("Tovarlar")} · 3-{t("qadam")}
                  </button>
                </li>
              )}
            </ul>
          </div>
        )}

        <div className="space-y-3">
          {docs.map((doc, i) => (
            <motion.div
              key={doc.key}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 p-4"
              data-testid="gen-doc"
            >
              <div className="grid size-11 place-items-center rounded-lg bg-cargo-blue/10 text-cargo-blue">
                {doc.href ? <Paperclip className="size-5" /> : <FileText className="size-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-slate-700">{doc.title}</p>
                <span
                  className={cn(
                    "mt-0.5 inline-flex items-center gap-1 text-[12.5px]",
                    doc.ready ? "text-cargo-green" : "text-amber-600",
                  )}
                >
                  {doc.ready ? <CheckCircle2 className="size-3.5" /> : <Clock className="size-3.5" />}
                  {doc.ready ? t("Tayyor") : doc.hint}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {doc.onPrint && (
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={doc.onPrint} disabled={opening}>
                    {opening ? <Loader2 className="size-4 animate-spin" /> : <Printer className="size-4" />} {t("Chop etish")}
                  </Button>
                )}
                {doc.onDownload && (
                  <Button size="sm" className="gap-1.5 bg-cargo-blue hover:bg-cargo-blue-600" onClick={doc.onDownload}>
                    <Download className="size-4" /> {t("Yuklab olish")}
                  </Button>
                )}
                {doc.href && (
                  <a
                    href={doc.href}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md bg-cargo-blue px-3 text-sm font-medium text-white hover:bg-cargo-blue-600"
                  >
                    <Download className="size-4" /> {t("Yuklab olish")}
                  </a>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* QR + yuborish */}
      <div className="space-y-4">
        <div className="flex flex-col items-center rounded-lg border border-slate-200 p-5">
          <div className="grid size-40 place-items-center overflow-hidden rounded-lg bg-slate-50 text-slate-300">
            {/* eslint-disable-next-line @next/next/no-img-element -- data: URL */}
            {qr ? <img src={qr} alt="QR" className="size-40" data-testid="qr-img" /> : <QrCode className="size-28" strokeWidth={1} />}
          </div>
          <p className="mt-3 text-center text-[13px] text-slate-500">
            {t("Deklaratsiyani tekshirish uchun")}
            <br />
            {t("QR-kodni skanerlang")}
          </p>
          <p className="mt-1 text-center font-semibold text-cargo-blue" data-testid="decl-number">
            {number}
          </p>
        </div>
        <Button
          className="w-full gap-2 bg-cargo-green py-6 text-base hover:bg-cargo-green/90"
          disabled={!canSend || ui.kind === "sending" || ui.kind === "waiting"}
          onClick={() => void submit()}
          data-testid="step5-send"
        >
          {ui.kind === "sending" ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" />}
          {t("Deklaratsiyani yuborish")}
        </Button>
        {disabledReason && <p className="text-center text-[12px] text-slate-400">{t(disabledReason)}</p>}
        {!complete && !disabledReason && (
          <p className="text-center text-[12px] text-amber-600">{t("Ba’zi maydonlar to‘ldirilmagan — baribir yuborish mumkin.")}</p>
        )}
      </div>
    </div>
  );
}
