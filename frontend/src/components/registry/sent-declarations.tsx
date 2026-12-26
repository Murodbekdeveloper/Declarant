"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FilePlus2, Send } from "lucide-react";
import { listDeclarations, type Declaration, type DeclarationCategory, type DeclarationStatus } from "@/lib/api";
import { CATEGORY_TITLES } from "@/lib/categories";
import { formatDateTime, transportLabel } from "@/lib/format";
import { useT } from "@/i18n/i18n-provider";
import type { TFunction } from "@/i18n/translate";
import { DeclarationDetail } from "./declaration-detail";
import {
  PageHeader,
  RefreshButton,
  RegistryTable,
  StatCard,
  StatusBadge,
  useAsyncData,
  type Column,
} from "./registry";

const STATUS_FILTERS: { value: DeclarationStatus | ""; label: string }[] = [
  { value: "", label: "Barchasi" },
  { value: "PENDING_CONFIRMATION", label: "Tasdiq kutilmoqda" },
  { value: "CONFIRMED", label: "Tasdiqlangan" },
  { value: "REJECTED", label: "Rad etilgan" },
];

function makeColumns(t: TFunction): Column<Declaration>[] {
  return [
    { key: "number", header: "Raqami", render: (d) => <span className="font-semibold text-cargo-blue">{d.number}</span> },
    { key: "date", header: "Yuborilgan sana", render: (d) => formatDateTime(d.created_at) },
    { key: "transport", header: "Transport turi", render: (d) => transportLabel(d.transport_type, t) },
    { key: "plate", header: "Davlat raqami", render: (d) => d.vehicle_plate ?? "—" },
    { key: "sender", header: "Jo‘natuvchi", render: (d) => d.sender ?? "—" },
    { key: "receiver", header: "Qabul qiluvchi", render: (d) => d.receiver ?? "—" },
    { key: "goods", header: "Tovarlar", render: (d) => (Array.isArray(d.goods) ? d.goods.length : 0) },
    { key: "status", header: "Holati", render: (d) => <StatusBadge status={d.status} /> },
  ];
}

export function SentDeclarations({ category }: { category: DeclarationCategory }) {
  const t = useT();
  const [status, setStatus] = useState<DeclarationStatus | "">("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Declaration | null>(null);
  const { data, error, loading, reload } = useAsyncData(
    () => listDeclarations({ category, status: status || undefined, search, limit: 200 }),
    [category, status, search],
  );
  const columns = useMemo(() => makeColumns(t), [t]);

  // Tasdiq kutilayotganlar bo'lsa — holatni avtomatik yangilab turamiz
  const hasPending = data?.items.some((d) => d.status === "PENDING_CONFIRMATION");
  useEffect(() => {
    if (!hasPending) return;
    const id = window.setInterval(reload, 5000);
    return () => window.clearInterval(id);
  }, [hasPending, reload]);

  const items = data?.items ?? [];
  const count = (s: DeclarationStatus) => items.filter((d) => d.status === s).length;
  const categoryTitle = t(CATEGORY_TITLES[category]);

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <PageHeader
        icon={Send}
        title={`${t("Yuborilgan deklaratsiyalar")} — ${categoryTitle}`}
        subtitle="Telegram orqali tasdiqlashga yuborilgan deklaratsiyalar va ularning holati"
        actions={
          <>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as DeclarationStatus | "")}
              className="h-9 rounded-md border border-slate-300 bg-white px-2 text-[13.5px]"
              aria-label={t("Holat bo'yicha filtr")}
            >
              {STATUS_FILTERS.map((s) => (
                <option key={s.value} value={s.value}>
                  {t(s.label)}
                </option>
              ))}
            </select>
            <RefreshButton onClick={reload} loading={loading} />
            <Link
              href="/declarations/create"
              className="inline-flex items-center gap-2 rounded-md bg-cargo-blue px-3 py-2 text-[13px] font-semibold text-white hover:bg-cargo-blue-600"
            >
              <FilePlus2 className="size-4" /> {t("Yangi deklaratsiya")}
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Jami" value={data?.total ?? "—"} />
        <StatCard label="Tasdiq kutilmoqda" value={data ? count("PENDING_CONFIRMATION") : "—"} tone="amber" />
        <StatCard label="Tasdiqlangan" value={data ? count("CONFIRMED") : "—"} tone="green" />
        <StatCard label="Rad etilgan" value={data ? count("REJECTED") : "—"} tone="red" />
      </div>

      <RegistryTable
        columns={columns}
        rows={data ? items : null}
        loading={loading}
        error={error}
        onRetry={reload}
        rowKey={(d) => d.id}
        onRowClick={setSelected}
        serverSearch={setSearch}
        emptyTitle={t("{category} bo'yicha yuborilgan deklaratsiya yo'q", { category: categoryTitle })}
        emptyHint={
          <>
            {t("Deklaratsiyani")}{" "}
            <Link href="/declarations/create" className="text-cargo-blue hover:underline">
              {t("yarating")}
            </Link>{" "}
            {t("va \"Tasdiqlashga yuborish\" tugmasini bosing — u shu yerda paydo bo'ladi.")}
            {category === "temir-yol" && ` (${t("Transport turi")}: 50 - ${t("Temir yo‘l")})`}
          </>
        }
      />

      <DeclarationDetail declaration={selected} onClose={() => setSelected(null)} onDeleted={reload} />
    </div>
  );
}
