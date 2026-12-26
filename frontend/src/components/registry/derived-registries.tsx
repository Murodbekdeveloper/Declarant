"use client";

/** Deklaratsiyalardan olinadigan reyestrlar: TIF ishtirokchilari, Yuk operatsiyalari, E-kontrakt. */
import { useState } from "react";
import Link from "next/link";
import { FileText, Users, Warehouse } from "lucide-react";
import {
  listContracts,
  listCargoOperations,
  listDeclarations,
  listParticipants,
  type CargoOperation,
  type Contract,
  type Declaration,
  type Participant,
} from "@/lib/api";
import { countryLabel, currencyLabel, formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { useT } from "@/i18n/i18n-provider";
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

function EmptyHint() {
  const t = useT();
  return (
    <>
      {t("Ma'lumotlar Telegram orqali tasdiqlashga yuborilgan deklaratsiyalardan olinadi.")}{" "}
      <Link href="/declarations/create" className="text-cargo-blue hover:underline">
        {t("Deklaratsiya yaratish")}
      </Link>
    </>
  );
}

/** Raqami bosilganda deklaratsiya tafsilotini ochish */
function useDeclarationOpener() {
  const [selected, setSelected] = useState<Declaration | null>(null);
  const [loadingNo, setLoadingNo] = useState<string | null>(null);
  const open = async (number: string) => {
    setLoadingNo(number);
    try {
      const res = await listDeclarations({ search: number, limit: 5 });
      setSelected(res.items.find((d) => d.number === number) ?? null);
    } finally {
      setLoadingNo(null);
    }
  };
  const drawer = <DeclarationDetail declaration={selected} onClose={() => setSelected(null)} />;
  const link = (number: string) => (
    <button
      onClick={(e) => {
        e.stopPropagation();
        void open(number);
      }}
      className="font-semibold text-cargo-blue hover:underline"
    >
      {loadingNo === number ? "…" : number}
    </button>
  );
  return { drawer, link };
}

// ================================================================ TIF ishtirokchilari

const ROLE_LABELS: Record<Participant["role"], string> = {
  sender: "Yuk jo‘natuvchi",
  receiver: "Yuk qabul qiluvchi",
  carrier: "Tashuvchi",
  broker: "Bojxona brokeri",
};

export function ParticipantsRegistry() {
  const t = useT();
  const [role, setRole] = useState<Participant["role"] | "">("");
  const { data, error, loading, reload } = useAsyncData(() => listParticipants(), []);
  const { drawer, link } = useDeclarationOpener();
  const items = (data?.items ?? []).filter((p) => !role || p.role === role);

  const columns: Column<Participant>[] = [
    { key: "name", header: "Nomi", searchValue: (p) => p.name, render: (p) => <span className="font-medium">{p.name}</span> },
    { key: "role", header: "Roli", searchValue: (p) => t(ROLE_LABELS[p.role]), render: (p) => t(ROLE_LABELS[p.role]) },
    { key: "tax", header: "STIR", searchValue: (p) => p.tax_id, render: (p) => p.tax_id ?? "—" },
    { key: "country", header: "Davlati", searchValue: (p) => countryLabel(p.country, t), render: (p) => countryLabel(p.country, t) },
    {
      key: "type",
      header: "Shaxs turi",
      render: (p) => (p.person_type === "yuridik" ? t("Yuridik") : p.person_type === "jismoniy" ? t("Jismoniy") : "—"),
    },
    { key: "phone", header: "Telefon", searchValue: (p) => p.phone, render: (p) => p.phone ?? "—" },
    { key: "count", header: "Deklaratsiyalar", render: (p) => p.declarations_count },
    { key: "last", header: "Oxirgi deklaratsiya", searchValue: (p) => p.last_declaration_number, render: (p) => link(p.last_declaration_number) },
  ];

  const all = data?.items ?? [];
  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <PageHeader
        icon={Users}
        title="TIF ishtirokchilari ro‘yxati"
        subtitle="Tashqi iqtisodiy faoliyat ishtirokchilari — deklaratsiyalardagi jo‘natuvchi, qabul qiluvchi, tashuvchi va brokerlar"
        actions={
          <>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Participant["role"] | "")}
              className="h-9 rounded-md border border-slate-300 bg-white px-2 text-[13.5px]"
              aria-label={t("Rol bo'yicha filtr")}
            >
              <option value="">{t("Barcha rollar")}</option>
              {Object.entries(ROLE_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {t(l)}
                </option>
              ))}
            </select>
            <RefreshButton onClick={reload} loading={loading} />
          </>
        }
      />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {(Object.keys(ROLE_LABELS) as Participant["role"][]).map((r) => (
          <StatCard key={r} label={ROLE_LABELS[r]} value={data ? all.filter((p) => p.role === r).length : "—"} />
        ))}
      </div>
      <RegistryTable
        columns={columns}
        rows={data ? items : null}
        loading={loading}
        error={error}
        onRetry={reload}
        rowKey={(p) => `${p.role}:${p.name}`}
        emptyTitle="Ishtirokchilar hali yo'q"
        emptyHint={<EmptyHint />}
      />
      {drawer}
    </div>
  );
}

// ================================================================ Yuk operatsiyalari

export function CargoOperationsRegistry() {
  const t = useT();
  const { data, error, loading, reload } = useAsyncData(() => listCargoOperations(), []);
  const { drawer, link } = useDeclarationOpener();
  const items = data?.items ?? [];

  const columns: Column<CargoOperation>[] = [
    { key: "decl", header: "Deklaratsiya", searchValue: (o) => o.declaration_number, render: (o) => link(o.declaration_number) },
    { key: "date", header: "Sana", render: (o) => formatDateTime(o.created_at) },
    {
      key: "smr",
      header: "CMR",
      searchValue: (o) => o.smr_number,
      render: (o) => (o.smr_number ? `${o.smr_number}${o.smr_date ? ` / ${formatDate(o.smr_date)}` : ""}` : "—"),
    },
    {
      key: "route",
      header: "Yo‘nalish",
      searchValue: (o) => `${countryLabel(o.start_country, t)} ${countryLabel(o.end_country, t)}`,
      render: (o) => `${countryLabel(o.start_country, t)} → ${countryLabel(o.end_country, t)}`,
    },
    {
      key: "plate",
      header: "Transport",
      searchValue: (o) => `${o.vehicle_plate ?? ""} ${o.trailer_plate ?? ""}`,
      render: (o) => [o.vehicle_plate, o.trailer_plate].filter(Boolean).join(" / ") || "—",
    },
    { key: "pk", header: "Joylar", render: (o) => formatNumber(o.packages_count, 0) },
    { key: "w", header: "Vazn (kg)", render: (o) => formatNumber(o.weight_kg) },
    { key: "g", header: "Tovarlar", render: (o) => o.goods_count },
    { key: "parties", header: "Jo‘natuvchi → Qabul qiluvchi", searchValue: (o) => `${o.sender ?? ""} ${o.receiver ?? ""}`, render: (o) => `${o.sender ?? "—"} → ${o.receiver ?? "—"}` },
    { key: "status", header: "Holati", render: (o) => <StatusBadge status={o.status} /> },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <PageHeader
        icon={Warehouse}
        title="Yuk operatsiyalari"
        subtitle="Deklaratsiyalar bo‘yicha yuk tashish operatsiyalari: CMR, yo‘nalish, transport, vazn"
        actions={<RefreshButton onClick={reload} loading={loading} />}
      />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Operatsiyalar" value={data ? items.length : "—"} />
        <StatCard label="Jami joylar" value={data ? formatNumber(items.reduce((s, o) => s + (o.packages_count ?? 0), 0), 0) : "—"} tone="slate" />
        <StatCard label="Jami vazn (kg)" value={data ? formatNumber(items.reduce((s, o) => s + (o.weight_kg ?? 0), 0)) : "—"} tone="slate" />
        <StatCard label="Tasdiqlangan" value={data ? items.filter((o) => o.status === "CONFIRMED").length : "—"} tone="green" />
      </div>
      <RegistryTable
        columns={columns}
        rows={data ? items : null}
        loading={loading}
        error={error}
        onRetry={reload}
        rowKey={(o) => o.declaration_id}
        emptyTitle="Yuk operatsiyalari hali yo'q"
        emptyHint={<EmptyHint />}
      />
      {drawer}
    </div>
  );
}

// ================================================================ E-kontrakt

export function ContractsRegistry() {
  const t = useT();
  const { data, error, loading, reload } = useAsyncData(() => listContracts(), []);
  const { drawer, link } = useDeclarationOpener();
  const items = data?.items ?? [];

  const columns: Column<Contract>[] = [
    {
      key: "inv",
      header: "Invoys / kontrakt",
      searchValue: (c) => c.invoice_number,
      render: (c) => (
        <div>
          <div className="font-medium">{c.invoice_number ?? "—"}</div>
          {c.invoice_date && <div className="text-[12px] text-slate-500">{formatDate(c.invoice_date)}</div>}
        </div>
      ),
    },
    {
      key: "seller",
      header: "Sotuvchi",
      searchValue: (c) => c.seller,
      render: (c) => (
        <div>
          <div>{c.seller ?? "—"}</div>
          {c.seller_country && <div className="text-[12px] text-slate-500">{countryLabel(c.seller_country, t)}</div>}
        </div>
      ),
    },
    {
      key: "buyer",
      header: "Xaridor",
      searchValue: (c) => c.buyer,
      render: (c) => (
        <div>
          <div>{c.buyer ?? "—"}</div>
          {c.buyer_country && <div className="text-[12px] text-slate-500">{countryLabel(c.buyer_country, t)}</div>}
        </div>
      ),
    },
    {
      key: "terms",
      header: "Yetkazib berish",
      searchValue: (c) => `${c.delivery_terms ?? ""} ${c.delivery_place ?? ""}`,
      render: (c) => [c.delivery_terms, c.delivery_place].filter(Boolean).join(" ") || "—",
    },
    { key: "goods", header: "Tovarlar", render: (c) => c.goods_count },
    {
      key: "value",
      header: "Qiymati",
      render: (c) => (c.total_value != null ? `${formatNumber(c.total_value)} ${c.currency?.split(",").map(currencyLabel).join(", ") ?? ""}` : "—"),
    },
    { key: "decl", header: "Deklaratsiya", searchValue: (c) => c.declaration_number, render: (c) => link(c.declaration_number) },
    { key: "status", header: "Holati", render: (c) => <StatusBadge status={c.status} /> },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <PageHeader
        icon={FileText}
        title="E-kontrakt"
        subtitle="Tashqi savdo kontraktlari va invoyslari — deklaratsiyalardagi sotuvchi/xaridor, shartlar va tovar qiymati"
        actions={<RefreshButton onClick={reload} loading={loading} />}
      />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <StatCard label="Kontraktlar" value={data ? items.length : "—"} />
        <StatCard label="Invoys raqami bor" value={data ? items.filter((c) => c.invoice_number).length : "—"} tone="slate" />
        <StatCard label="Tasdiqlangan" value={data ? items.filter((c) => c.status === "CONFIRMED").length : "—"} tone="green" />
      </div>
      <RegistryTable
        columns={columns}
        rows={data ? items : null}
        loading={loading}
        error={error}
        onRetry={reload}
        rowKey={(c) => c.declaration_id}
        emptyTitle="Kontraktlar hali yo'q"
        emptyHint={<EmptyHint />}
      />
      {drawer}
    </div>
  );
}
