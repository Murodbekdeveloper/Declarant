"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Loader2, Printer } from "lucide-react";
import { attachmentUrl, getDeclaration, type Declaration } from "@/lib/api";
import { SECTIONS, displayValue } from "@/lib/declaration-view";
import { formatDateTime, formatNumber } from "@/lib/format";
import { currencyCode, optionLabel, UNITS, COUNTRIES_ORIGIN } from "@/lib/options";
import { useT } from "@/i18n/i18n-provider";

type DocEntry = { id: string; type: string; type_label?: string; number?: string; date?: string; attachment_id?: string; file_name?: string };

export function PrintDeclaration({ id }: { id: string }) {
  const t = useT();
  const [d, setD] = useState<Declaration | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDeclaration(id)
      .then(setD)
      .catch((e: Error) => setError(e.message));
  }, [id]);

  useEffect(() => {
    if (!d) return;
    const url = `${window.location.origin}/print/declarations/${d.id}`;
    QRCode.toDataURL(url, { margin: 1, width: 200 }).then(setQr).catch(() => setQr(null));
  }, [d]);

  if (error) return <p className="p-8 text-red-600">{error}</p>;
  if (!d) return <div className="grid h-screen place-items-center text-slate-400"><Loader2 className="size-6 animate-spin" /></div>;

  const f = d.form_fields ?? {};
  const docs = (Array.isArray(f.additional_docs) ? f.additional_docs : []) as DocEntry[];
  const goods = Array.isArray(d.goods) ? (d.goods as Record<string, unknown>[]) : [];

  return (
    <div className="mx-auto max-w-[900px] bg-white p-8 text-[12.5px] text-slate-800 print:p-0">
      <div className="mb-4 flex items-start justify-between gap-6 print:hidden">
        <p className="text-slate-500">{t("Chop etish uchun Ctrl/⌘+P bosing")}</p>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-md bg-cargo-blue px-4 py-2 font-semibold text-white"
        >
          <Printer className="size-4" /> {t("Chop etish")}
        </button>
      </div>

      <div className="flex items-start justify-between gap-6 border-b-2 border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold">{t("Elektron deklaratsiya")}</h1>
          <p className="mt-1 text-[15px] font-semibold">{d.number}</p>
          <p className="text-slate-500">
            {t("Holat")}: {t(STATUS_TEXT[d.status] ?? d.status)} · {t("Yaratilgan")}: {formatDateTime(d.created_at)}
          </p>
        </div>
        {qr && (
          // eslint-disable-next-line @next/next/no-img-element -- data: URL
          <img src={qr} alt="QR" className="size-28" />
        )}
      </div>

      <div className="mt-5 space-y-5">
        {SECTIONS.map((s) => {
          const rows = s.fields
            .map(([k, label]) => [label, displayValue(k, f[k], t)] as const)
            .filter(([, v]) => v);
          if (!rows.length) return null;
          return (
            <section key={s.title} className="break-inside-avoid">
              <h2 className="mb-1.5 border-b border-slate-300 pb-1 font-bold uppercase tracking-wide">{t(s.title)}</h2>
              <table className="w-full">
                <tbody>
                  {rows.map(([label, v]) => (
                    <tr key={label} className="border-b border-slate-100">
                      <td className="w-[40%] py-1 pr-3 text-slate-500">{t(label)}</td>
                      <td className="py-1 font-medium">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          );
        })}

        {docs.length > 0 && (
          <section className="break-inside-avoid">
            <h2 className="mb-1.5 border-b border-slate-300 pb-1 font-bold uppercase tracking-wide">{t("Qo‘shimcha hujjatlar")}</h2>
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-100 text-left">
                  <th className="border border-slate-300 px-2 py-1">№</th>
                  <th className="border border-slate-300 px-2 py-1">{t("Hujjat turi")}</th>
                  <th className="border border-slate-300 px-2 py-1">{t("Hujjat raqami")}</th>
                  <th className="border border-slate-300 px-2 py-1">{t("Hujjat sanasi")}</th>
                  <th className="border border-slate-300 px-2 py-1">{t("Fayl")}</th>
                </tr>
              </thead>
              <tbody>
                {docs.map((x, i) => (
                  <tr key={x.id ?? i}>
                    <td className="border border-slate-300 px-2 py-1">{i + 1}</td>
                    <td className="border border-slate-300 px-2 py-1">{t(x.type_label ?? x.type)}</td>
                    <td className="border border-slate-300 px-2 py-1">{x.number || "—"}</td>
                    <td className="border border-slate-300 px-2 py-1">{x.date || "—"}</td>
                    <td className="border border-slate-300 px-2 py-1">
                      {x.attachment_id ? (
                        <a href={attachmentUrl(x.attachment_id)} className="text-cargo-blue underline print:text-slate-800 print:no-underline">
                          {x.file_name}
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {goods.length > 0 && (
          <section className="break-inside-avoid">
            <h2 className="mb-1.5 border-b border-slate-300 pb-1 font-bold uppercase tracking-wide">
              {t("Tovarlar")} ({goods.length})
            </h2>
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-100 text-left">
                  <th className="border border-slate-300 px-2 py-1">№</th>
                  <th className="border border-slate-300 px-2 py-1">{t("TIF TN kodi")}</th>
                  <th className="border border-slate-300 px-2 py-1">{t("Tovar nomi va tafsiloti")}</th>
                  <th className="border border-slate-300 px-2 py-1">{t("Mamlakat")}</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">{t("Miqdori")}</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">{t("Brutto")}</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">{t("Qiymati")}</th>
                </tr>
              </thead>
              <tbody>
                {goods.map((g, i) => {
                  const origin = COUNTRIES_ORIGIN.find((c) => c.value === g.country_origin);
                  const v = g.invoice_value !== undefined && g.invoice_value !== "" ? Number(g.invoice_value) : null;
                  return (
                    <tr key={i}>
                      <td className="border border-slate-300 px-2 py-1">{i + 1}</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{String(g.hs_code ?? "—")}</td>
                      <td className="border border-slate-300 px-2 py-1">{String(g.name ?? "—")}</td>
                      <td className="border border-slate-300 px-2 py-1">{origin ? t(origin.label) : "—"}</td>
                      <td className="border border-slate-300 px-2 py-1 text-right">
                        {g.quantity ? `${g.quantity} ${t(optionLabel(UNITS, String(g.unit ?? "")))}` : "—"}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-right">{g.gross_weight ? String(g.gross_weight) : "—"}</td>
                      <td className="border border-slate-300 px-2 py-1 text-right">
                        {v !== null && !Number.isNaN(v) ? `${formatNumber(v)} ${currencyCode(String(g.currency ?? ""))}` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
      </div>

      <p className="mt-8 text-[11px] text-slate-400">
        {t("Ushbu hujjat elektron tizimda tayyorlandi. Rasmiy tasdiq — Telegram orqali tasdiqlovchi qarori bilan.")}
      </p>
    </div>
  );
}

const STATUS_TEXT: Record<string, string> = {
  DRAFT: "Qoralama",
  PENDING_CONFIRMATION: "Tasdiq kutilmoqda",
  CONFIRMED: "Tasdiqlangan",
  REJECTED: "Rad etilgan",
};
