"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FileText, FolderArchive, Loader2, Upload } from "lucide-react";
import { deleteDocument, getDocument, listDocuments, type DocumentDetail, type DocumentListItem } from "@/lib/api";
import { formatBytes, formatDateTime, formatNumber } from "@/lib/format";
import { useT } from "@/i18n/i18n-provider";
import type { TFunction } from "@/i18n/translate";
import {
  DangerButton,
  DetailDrawer,
  KeyValueGrid,
  PageHeader,
  RefreshButton,
  RegistryTable,
  StatCard,
  StatusBadge,
  useAsyncData,
  type Column,
} from "./registry";

const TYPE_LABELS: Record<string, string> = {
  DEKLARATSIYA: "Deklaratsiya",
  INVOICE: "Invoys",
  PACKING_LIST: "Packing list",
  CMR: "CMR",
  GENERIC: "Universal",
  UNKNOWN: "Aniqlanmagan",
};

function typeLabel(type: string, t: TFunction): string {
  return t(TYPE_LABELS[type] ?? type);
}

function makeColumns(t: TFunction): Column<DocumentListItem>[] {
  return [
    {
      key: "files",
      header: "Fayllar",
      searchValue: (d) => d.original_filenames.join(" "),
      render: (d) => (
        <div className="space-y-0.5">
          {d.original_filenames.slice(0, 3).map((n, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <FileText className="size-3.5 shrink-0 text-cargo-blue" />
              <span className="max-w-[320px] truncate">{n}</span>
            </div>
          ))}
          {d.original_filenames.length > 3 && (
            <span className="text-[12px] text-slate-500">
              {t("+{n} ta fayl", { n: d.original_filenames.length - 3 })}
            </span>
          )}
        </div>
      ),
    },
    { key: "type", header: "Hujjat turi", searchValue: (d) => typeLabel(d.document_type, t), render: (d) => typeLabel(d.document_type, t) },
    { key: "pages", header: "Sahifalar", render: (d) => `${d.pages_processed} / ${d.total_pages}` },
    { key: "date", header: "Yuklangan sana", searchValue: (d) => formatDateTime(d.created_at), render: (d) => formatDateTime(d.created_at) },
    { key: "job", header: "Job ID", searchValue: (d) => d.job_id, render: (d) => <span className="font-mono text-[12px] text-slate-500">{d.job_id.slice(0, 12)}…</span> },
    { key: "status", header: "Holati", searchValue: (d) => d.status, render: (d) => <StatusBadge status={d.status} /> },
  ];
}

export function EArchive() {
  const t = useT();
  const { data, error, loading, reload } = useAsyncData(() => listDocuments({ limit: 200 }), []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const columns = useMemo(() => makeColumns(t), [t]);

  const processing = data?.some((d) => d.status === "PENDING" || d.status === "PROCESSING");
  useEffect(() => {
    if (!processing) return;
    const id = window.setInterval(reload, 4000);
    return () => window.clearInterval(id);
  }, [processing, reload]);

  const docs = data ?? [];
  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <PageHeader
        icon={FolderArchive}
        title="E-Arxiv"
        subtitle="AI orqali tahlil qilingan barcha yuklangan hujjatlar arxivi"
        actions={
          <>
            <RefreshButton onClick={reload} loading={loading} />
            <Link
              href="/declarations/create"
              className="inline-flex items-center gap-2 rounded-md bg-cargo-blue px-3 py-2 text-[13px] font-semibold text-white hover:bg-cargo-blue-600"
            >
              <Upload className="size-4" /> {t("Hujjat yuklash")}
            </Link>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Jami yuklashlar" value={data ? docs.length : "—"} />
        <StatCard label="Fayllar" value={data ? docs.reduce((s, d) => s + d.original_filenames.length, 0) : "—"} tone="slate" />
        <StatCard label="Tahlil qilingan" value={data ? docs.filter((d) => d.status === "COMPLETED").length : "—"} tone="green" />
        <StatCard label="Xato / jarayonda" value={data ? docs.filter((d) => d.status !== "COMPLETED").length : "—"} tone="amber" />
      </div>
      <RegistryTable
        columns={columns}
        rows={data}
        loading={loading}
        error={error}
        onRetry={reload}
        rowKey={(d) => d.id}
        onRowClick={(d) => setSelectedId(d.id)}
        emptyTitle="Arxiv bo'sh"
        emptyHint={
          <>
            {t("Hujjatlar")}{" "}
            <Link href="/declarations/create" className="text-cargo-blue hover:underline">
              {t("deklaratsiya yaratish")}
            </Link>{" "}
            {t("sahifasidagi \"AI orqali avtomatik to'ldirish\" orqali yuklanadi.")}
          </>
        }
      />
      {selectedId && <DocumentDrawer id={selectedId} onClose={() => setSelectedId(null)} onDeleted={reload} />}
    </div>
  );
}

function DocumentDrawer({ id, onClose, onDeleted }: { id: string; onClose: () => void; onDeleted: () => void }) {
  const t = useT();
  const { data: doc, error, loading } = useAsyncData<DocumentDetail>(() => getDocument(id), [id]);
  const [busy, setBusy] = useState(false);
  const [delErr, setDelErr] = useState<string | null>(null);
  const [openJson, setOpenJson] = useState<number | null>(null);

  return (
    <DetailDrawer
      open
      onClose={onClose}
      title={<span className="flex items-center gap-3">{t("Hujjat tafsilotlari")} {doc && <StatusBadge status={doc.status} />}</span>}
      footer={
        doc && (
          <div className="flex justify-end">
            <DangerButton
              busy={busy}
              onClick={async () => {
                if (!window.confirm(t("Hujjat va uning fayllarini o'chirasizmi?"))) return;
                setBusy(true);
                setDelErr(null);
                try {
                  await deleteDocument(doc.id);
                  onDeleted();
                  onClose();
                } catch (e) {
                  setDelErr((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t("O'chirish")}
            </DangerButton>
          </div>
        )
      }
    >
      {loading && !doc && (
        <div className="py-10 text-center text-slate-500">
          <Loader2 className="mx-auto mb-2 size-6 animate-spin text-cargo-blue" /> {t("Yuklanmoqda...")}
        </div>
      )}
      {error && <p className="rounded-md bg-rose-50 px-3 py-2 text-[13px] text-rose-600">{error}</p>}
      {delErr && <p className="mb-3 rounded-md bg-rose-50 px-3 py-2 text-[13px] text-rose-600">{delErr}</p>}
      {doc && (
        <div className="space-y-6">
          <KeyValueGrid
            items={[
              ["Job ID", <span key="j" className="font-mono text-[12px]">{doc.job_id}</span>],
              ["Hujjat turi", typeLabel(doc.document_type, t)],
              ["Yuklangan", formatDateTime(doc.created_at)],
              ["Tahlil tugagan", formatDateTime(doc.processed_at)],
              ["Sahifalar", `${doc.pages_processed} / ${doc.total_pages}`],
              ["Umumiy hajm", formatBytes(doc.total_size_bytes)],
              ["AI model", doc.ai_model_used],
              ["Tahlil vaqti", doc.processing_ms ? `${(doc.processing_ms / 1000).toFixed(1)} ${t("s")}` : null],
              ["Tokenlar", doc.tokens_used ? formatNumber(doc.tokens_used, 0) : null],
            ]}
          />
          {doc.error_message && (
            <p className="rounded-md bg-rose-50 px-3 py-2 text-[13px] text-rose-600">
              {t("Xato")}: {doc.error_message}
            </p>
          )}
          <section>
            <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-cargo-blue">
              {t("Fayllar va AI natijalari")}
            </h3>
            <div className="space-y-2">
              {doc.original_filenames.map((name, i) => {
                const r = doc.extracted_data?.documents?.find((d) => d.document_index === i + 1);
                return (
                  <div key={i} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-medium text-slate-800">
                        <FileText className="size-4 text-cargo-blue" /> {name}
                      </span>
                      {r ? <StatusBadge status={r.status} /> : <StatusBadge status={doc.status} />}
                    </div>
                    {r && (
                      <p className="mt-1 text-[12.5px] text-slate-500">
                        {t("{n} sahifa", { n: r.page_count })} · {typeLabel(r.document_type, t)}
                        {r.error && ` · ${r.error}`}
                      </p>
                    )}
                    {r?.extracted_data && Object.keys(r.extracted_data).length > 0 && (
                      <>
                        <button
                          onClick={() => setOpenJson(openJson === i ? null : i)}
                          className="mt-2 text-[12.5px] font-medium text-cargo-blue hover:underline"
                        >
                          {openJson === i ? t("AI natijasini yashirish") : t("AI natijasini ko'rish (JSON)")}
                        </button>
                        {openJson === i && (
                          <pre className="mt-2 max-h-96 overflow-auto rounded-md bg-slate-900 p-3 text-[11.5px] leading-relaxed text-slate-100">
                            {JSON.stringify(r.extracted_data, null, 2)}
                          </pre>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </DetailDrawer>
  );
}
