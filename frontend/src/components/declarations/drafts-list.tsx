"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FilePlus2, Layers, Pencil, Trash2 } from "lucide-react";
import { DECLARATIONS_CHANGED, deleteDeclaration, listDeclarations, type Declaration } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useT } from "@/i18n/i18n-provider";
import type { TFunction } from "@/i18n/translate";
import { PageHeader, RefreshButton, RegistryTable, useAsyncData, type Column } from "@/components/registry/registry";
import { countFilled } from "@/lib/declaration-view";

function makeColumns(t: TFunction, onDelete: (d: Declaration) => void): Column<Declaration>[] {
  return [
    {
      key: "number",
      header: t("Raqam"),
      className: "font-semibold text-cargo-blue whitespace-nowrap",
      render: (d) => <Link href={`/declarations/create?id=${d.id}`} className="hover:underline">{d.number}</Link>,
      searchValue: (d) => d.number,
    },
    {
      key: "vehicle",
      header: t("Transport raqami"),
      render: (d) => d.vehicle_plate || "—",
      searchValue: (d) => d.vehicle_plate,
    },
    {
      key: "sender",
      header: t("Jo‘natuvchi"),
      render: (d) => d.sender || "—",
      searchValue: (d) => d.sender,
    },
    {
      key: "receiver",
      header: t("Qabul qiluvchi"),
      render: (d) => d.receiver || "—",
      searchValue: (d) => d.receiver,
    },
    {
      key: "filled",
      header: t("To‘ldirilgan"),
      className: "text-right tabular-nums",
      render: (d) => countFilled(d.form_fields) + (Array.isArray(d.goods) ? d.goods.length : 0),
    },
    {
      key: "updated",
      header: t("Oxirgi o‘zgarish"),
      className: "whitespace-nowrap",
      render: (d) => formatDateTime(d.updated_at ?? d.created_at),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (d) => (
        <span className="inline-flex items-center gap-1">
          <Link
            href={`/declarations/create?id=${d.id}`}
            aria-label={t("Tahrirlash")}
            className="rounded p-1.5 text-cargo-blue hover:bg-cargo-blue/10"
          >
            <Pencil className="size-4" />
          </Link>
          <button
            type="button"
            aria-label={t("O‘chirish")}
            onClick={(e) => {
              e.stopPropagation();
              onDelete(d);
            }}
            className="rounded p-1.5 text-cargo-red hover:bg-red-50"
          >
            <Trash2 className="size-4" />
          </button>
        </span>
      ),
    },
  ];
}

/** "Yangi deklaratsiyalar" — saqlangan qoralamalar ro'yxati (hali yuborilmagan). */
export function DraftsList() {
  const t = useT();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const { data, error, loading, reload } = useAsyncData(
    () => listDeclarations({ status: "DRAFT", search: search || undefined, limit: 200 }),
    [search],
  );

  useEffect(() => {
    window.addEventListener(DECLARATIONS_CHANGED, reload);
    return () => window.removeEventListener(DECLARATIONS_CHANGED, reload);
  }, [reload]);

  const items = useMemo(() => data?.items ?? [], [data]);

  async function onDelete(d: Declaration) {
    if (!window.confirm(t("{number} qoralamasini o‘chirasizmi?", { number: d.number }))) return;
    try {
      await deleteDeclaration(d.id);
      reload();
    } catch (e) {
      window.alert((e as Error).message);
    }
  }

  const columns = useMemo(() => makeColumns(t, onDelete), [t]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-5">
      <PageHeader
        icon={Layers}
        title={t("Yangi deklaratsiyalar")}
        subtitle={t("Saqlangan qoralamalar — hali Telegram'ga yuborilmagan deklaratsiyalar")}
        actions={
          <>
            <RefreshButton onClick={reload} loading={loading} />
            <button
              type="button"
              onClick={() => router.push("/declarations/create")}
              className="inline-flex items-center gap-2 rounded-lg bg-cargo-blue px-4 py-2 text-sm font-semibold text-white hover:bg-cargo-blue-600"
            >
              <FilePlus2 className="size-4" /> {t("Yangi deklaratsiya")}
            </button>
          </>
        }
      />
      <RegistryTable
        columns={columns}
        rows={data ? items : null}
        loading={loading}
        error={error}
        onRetry={reload}
        rowKey={(d) => d.id}
        onRowClick={(d) => router.push(`/declarations/create?id=${d.id}`)}
        serverSearch={setSearch}
        emptyTitle={t("Qoralamalar yo‘q")}
        emptyHint={t("«Yangi deklaratsiya» orqali boshlang.")}
      />
    </div>
  );
}
