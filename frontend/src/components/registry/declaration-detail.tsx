"use client";

import { useState } from "react";
import Link from "next/link";
import { Paperclip, Pencil, Printer } from "lucide-react";
import { attachmentUrl, deleteDeclaration, type Declaration } from "@/lib/api";
import type { AdditionalDoc } from "@/lib/form-store";
import { currencyLabel, formatDateTime, formatNumber } from "@/lib/format";
import { SECTIONS, displayValue as display } from "@/lib/declaration-view";
import { useT } from "@/i18n/i18n-provider";
import { DangerButton, DetailDrawer, KeyValueGrid, StatusBadge } from "./registry";

export function DeclarationDetail({
  declaration,
  onClose,
  onDeleted,
}: {
  declaration: Declaration | null;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!declaration) return null;
  const f = declaration.form_fields ?? {};
  const goods = Array.isArray(declaration.goods) ? declaration.goods : [];
  const docs = (Array.isArray(f.additional_docs) ? f.additional_docs : []) as AdditionalDoc[];

  return (
    <DetailDrawer
      open
      onClose={onClose}
      title={
        <span className="flex items-center gap-3">
          {t("Deklaratsiya")} {declaration.number} <StatusBadge status={declaration.status} />
        </span>
      }
      footer={
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] text-slate-500">
            {t("Yuborilgan")}: {formatDateTime(declaration.created_at)}
            {declaration.decided_at && ` · ${t("Qaror")}: ${formatDateTime(declaration.decided_at)}`}
          </span>
          <span className="flex items-center gap-2">
          <a
            href={`/print/declarations/${declaration.id}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-[13px] font-medium text-slate-600 hover:bg-slate-50"
          >
            <Printer className="size-4" /> {t("Chop etish")}
          </a>
          {(declaration.status === "REJECTED" || declaration.status === "DRAFT") && (
            <Link
              href={`/declarations/create?id=${declaration.id}`}
              className="inline-flex items-center gap-1.5 rounded-md bg-cargo-blue px-3 py-1.5 text-[13px] font-medium text-white hover:bg-cargo-blue-600"
            >
              <Pencil className="size-4" /> {t("Tahrirlash")}
            </Link>
          )}
          <DangerButton
            busy={busy}
            onClick={async () => {
              if (!window.confirm(t("{number} deklaratsiyasini o'chirasizmi?", { number: declaration.number }))) return;
              setBusy(true);
              setErr(null);
              try {
                await deleteDeclaration(declaration.id);
                onDeleted?.();
                onClose();
              } catch (e) {
                setErr((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t("O'chirish")}
          </DangerButton>
          </span>
        </div>
      }
    >
      {err && <p className="mb-3 rounded-md bg-rose-50 px-3 py-2 text-[13px] text-rose-600">{err}</p>}
      <div className="space-y-6">
        {SECTIONS.map((s) => {
          const items = s.fields
            .map(([k, label]) => [label, display(k, f[k], t)] as [string, string])
            .filter(([, v]) => v);
          if (!items.length) return null;
          return (
            <section key={s.title}>
              <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-cargo-blue">{t(s.title)}</h3>
              <KeyValueGrid items={items} />
            </section>
          );
        })}

        {docs.length > 0 && (
          <section>
            <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-cargo-blue">
              {t("Qo‘shimcha hujjatlar")} ({docs.length})
            </h3>
            <ul className="space-y-1 text-[13px]">
              {docs.map((d, i) => (
                <li key={d.id ?? i} className="flex flex-wrap items-center gap-2">
                  <span className="text-slate-500">{i + 1}.</span>
                  <span>{t(d.type_label ?? d.type)}</span>
                  {d.number && <span className="font-medium">№ {d.number}</span>}
                  {d.date && <span className="text-slate-500">{d.date}</span>}
                  {d.attachment_id && (
                    <a href={attachmentUrl(d.attachment_id)} className="inline-flex items-center gap-1 text-cargo-blue hover:underline">
                      <Paperclip className="size-3.5" /> {d.file_name}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-cargo-blue">
            {t("Tovarlar")} ({goods.length})
          </h3>
          {goods.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr className="bg-[#e8ebf7] text-left text-slate-700">
                    <th className="px-2 py-2">{t("HS kod")}</th>
                    <th className="px-2 py-2">{t("Nomi")}</th>
                    <th className="px-2 py-2">{t("Miqdor")}</th>
                    <th className="px-2 py-2">{t("Brutto")}</th>
                    <th className="px-2 py-2">{t("Qiymat")}</th>
                  </tr>
                </thead>
                <tbody>
                  {goods.map((g, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="px-2 py-1.5 font-mono">{String(g.hs_code ?? "—")}</td>
                      <td className="px-2 py-1.5">{String(g.name ?? "—")}</td>
                      <td className="px-2 py-1.5">{String(g.quantity ?? "—")}</td>
                      <td className="px-2 py-1.5">{String(g.gross_weight ?? "—")}</td>
                      <td className="px-2 py-1.5">
                        {g.invoice_value != null ? `${formatNumber(Number(g.invoice_value))} ${currencyLabel(String(g.currency ?? ""))}` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-[13px] text-slate-500">{t("Tovarlar kiritilmagan")}</p>
          )}
        </section>
      </div>
    </DetailDrawer>
  );
}
