"use client";

import { useState } from "react";
import { Info, FolderOpen, Search, FileText } from "lucide-react";
import { CargoTabs } from "@/components/wizard/cargo-tabs";
import { TnvedSearch } from "@/components/wizard/tnved-search";
import type { TnvedRow } from "@/lib/tnved-mock";
import { FieldLabel, SelectField, TextField } from "@/components/wizard/fields";
import { useFormStore, useFormField, type GoodsRow } from "@/lib/form-store";
import { Sparkles } from "lucide-react";
import {
  TableControls,
  SortTh,
  TablePagination,
  FxWidget,
} from "@/components/wizard/data-table-shell";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DELIVERY_TERMS,
  DEST_POSTS,
  WAREHOUSES,
  DOC_TYPES,
  TOVAR_TOIFA,
  TOVAR_GURUH,
  PACK_TYPES,
  UNITS,
  CURRENCIES,
  COUNTRIES_ORIGIN,
  STEP3_GOODS,
} from "@/lib/options";

function IconBtn({ children }: { children: React.ReactNode }) {
  return (
    <button
      type="button"
      className="grid size-10 shrink-0 place-items-center rounded-md border border-cargo-blue/30 text-cargo-blue transition hover:bg-cargo-blue/10"
    >
      {children}
    </button>
  );
}

/** SMR/Invoice field with folder icon and controlled state. */
function SmrField({ fieldKey, label }: { fieldKey: string; label: string }) {
  const { value, setValue, meta } = useFormField(fieldKey);
  const autoFilled = !!meta?.auto_filled;
  return (
    <div>
      <FieldLabel autoFilled={autoFilled}>{label}</FieldLabel>
      <div className="flex gap-2">
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className={autoFilled ? "border-emerald-300 bg-emerald-50/40" : ""}
        />
        <IconBtn>
          <FolderOpen className="size-5" />
        </IconBtn>
      </div>
      {autoFilled && meta?.source_file && (
        <p className="mt-1 text-[11px] text-emerald-600/80">AI: {meta.source_file}</p>
      )}
    </div>
  );
}

/* ============ Tab 1: Yuk kuzatuv hujjatlari ============ */
function CargoDocsTab() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <SmrField fieldKey="cargo_docs.smr_number" label="SMR raqami" />
        <TextField label="SMR sanasi" placeholder="dd/mm/yyyy" fieldKey="cargo_docs.smr_date" />
        <SmrField fieldKey="cargo_docs.invoice_number" label="Invoys raqami" />
        <TextField label="Invoys sanasi" placeholder="dd/mm/yyyy" fieldKey="cargo_docs.invoice_date" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <SelectField
          label="Yetkazib berish sharti"
          options={DELIVERY_TERMS}
          fieldKey="cargo_docs.delivery_terms"
        />
        <TextField label="Yetkazib berish joyi" placeholder="TOSHKENT" fieldKey="cargo_docs.delivery_place" />
        <TextField label="Joylar soni" placeholder="0" type="number" fieldKey="cargo_docs.packages_count" />
        <TextField label="Mah. v-lari (kg)" placeholder="0.00" type="number" fieldKey="cargo_docs.weight_kg" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <TextField label="Yuk jo‘natuvchi" placeholder="Tashkilot nomi" fieldKey="cargo_docs.sender" />
        <TextField label="Yuk qabul qiluvchi" placeholder="Tashkilot nomi" fieldKey="cargo_docs.receiver" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SelectField label="Manzil bojxona posti" options={DEST_POSTS} defaultValue="26002" />
        <SelectField
          label="Yuk tushiriladigan bojxona ombori"
          options={WAREHOUSES}
          placeholder="Hech narsa tanlanmagan"
        />
      </div>

      {/* Qo'shimcha hujjatlar */}
      <div className="pt-2">
        <div className="mb-4 flex items-center justify-center gap-2 border-b border-slate-200 pb-2">
          <h3 className="text-center font-semibold text-slate-700">Qo‘shimcha hujjatlar</h3>
          <Info className="size-4 text-cargo-blue" />
        </div>

        <div className="grid items-end gap-4 md:grid-cols-2 lg:grid-cols-4">
          <SelectField label="Hujjat turi" options={DOC_TYPES} placeholder="Hech narsa tanlanmagan" />
          <div>
            <FieldLabel info={false}>Hujjat raqami</FieldLabel>
            <Input />
          </div>
          <div>
            <FieldLabel info={false}>Hujjat sanasi</FieldLabel>
            <Input placeholder="dd/mm/yyyy" />
          </div>
          <div>
            <FieldLabel info={false}>Hujjat fayli</FieldLabel>
            <div className="flex items-center overflow-hidden rounded-md border border-slate-200">
              <span className="flex flex-1 items-center gap-1.5 px-3 text-[13px] text-slate-400">
                <FileText className="size-4 text-cargo-red" /> Faylni biriktiring
              </span>
              <span className="bg-slate-100 px-4 py-2 text-[13px] font-medium text-slate-600">
                Tanlang...
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <TableControls defaultRows="10" />
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <SortTh className="w-12">№</SortTh>
                  <SortTh>Hujjat kodi</SortTh>
                  <SortTh>Hujjat turi</SortTh>
                  <SortTh>Hujjat raqami</SortTh>
                  <SortTh>Hujjat sanasi</SortTh>
                  <SortTh>Fayl biriktirish</SortTh>
                  <SortTh>O‘chirish</SortTh>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={7} className="bg-slate-50 py-3 text-center text-[13px] text-slate-400">
                    Jadval bo‘sh
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="pt-2 text-[13px] text-slate-500">ma’lumot topilmadi,</p>
          <TablePagination info="" />
        </div>
      </div>
    </div>
  );
}

/** Maps a unit label coming from the TNVED reference to a UNITS option value. */
const UNIT_MAP: Record<string, string> = { dona: "796", kg: "166", m: "006", litr: "112" };

/* ============ Tab 2: Tovar to'g'risidagi ma'lumotlar ============ */
function GoodsTab() {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [unit, setUnit] = useState<string | undefined>(undefined);

  function handleSelect(row: TnvedRow) {
    setCode(row.id);
    setName(row.name);
    setUnit(UNIT_MAP[row.unit1] ?? undefined);
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <FieldLabel>TIF TN kodi</FieldLabel>
          <TnvedSearch value={code} onSelect={handleSelect} />
        </div>
        <SelectField label="Tovar toifasi" options={TOVAR_TOIFA} placeholder="Hech narsa tanlanmagan" />
        <SelectField label="Tovar guruhi" options={TOVAR_GURUH} placeholder="Hech narsa tanlanmagan" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr_auto]">
        <div>
          <FieldLabel>Tovarning brendi, modeli va savdo belgisi.</FieldLabel>
          <Textarea rows={3} placeholder="Tovarning brendi, modeli va savdo belgisi." />
        </div>
        <div>
          <FieldLabel>Tovar nomi va tafsiloti</FieldLabel>
          <Textarea
            rows={3}
            placeholder="Tovar nomi va tafsiloti"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <FxWidget />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <SelectField label="Ishlab chiqarilgan mamlakat" options={COUNTRIES_ORIGIN} placeholder="Hech narsa tanlanmagan" />
        <SelectField label="Qadoq turi" options={PACK_TYPES} placeholder="Hech narsa tanlanmagan" />
        <div>
          <FieldLabel>O‘lchov birligi</FieldLabel>
          <Select value={unit} onValueChange={(v) => setUnit(v ?? undefined)}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Hech narsa tanlanmagan" />
            </SelectTrigger>
            <SelectContent>
              {UNITS.map((u) => (
                <SelectItem key={u.value} value={u.value}>
                  {u.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <FieldLabel>Miqdori</FieldLabel>
          <Input />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <FieldLabel>Brutto vazni</FieldLabel>
          <Input />
        </div>
        <div>
          <FieldLabel>Netto vazni</FieldLabel>
          <Input />
        </div>
        <div>
          <FieldLabel>Faktura qiymati</FieldLabel>
          <Input />
        </div>
        <SelectField label="Valyuta turi" options={CURRENCIES} placeholder="Hech narsa tanlanmagan" />
      </div>

      <div className="pt-2">
        <TableControls defaultRows="15" />
        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <SortTh className="w-10">№</SortTh>
                <SortTh>TIF TN kodi</SortTh>
                <SortTh>Tovar toifasi</SortTh>
                <SortTh>Tovar guruhi</SortTh>
                <SortTh>Tovarning brendi, modeli va savdo belgisi.</SortTh>
                <SortTh>Tovar nomi va tafsiloti</SortTh>
                <SortTh>Valyuta</SortTh>
              </tr>
            </thead>
            <GoodsTableBody />
            </table>
        </div>
        <GoodsTablePagination />
      </div>
    </div>
  );
}

function GoodsTableBody() {
  const { state } = useFormStore();
  const aiGoods: GoodsRow[] = state.goods || [];

  // If AI populated goods, use them; otherwise fall back to mock STEP3_GOODS
  if (aiGoods.length > 0) {
    let totalGross = 0;
    let totalValue = 0;
    aiGoods.forEach((g) => {
      const gw = typeof g.gross_weight === "number" ? g.gross_weight : parseFloat(String(g.gross_weight || 0)) || 0;
      const iv = typeof g.invoice_value === "number" ? g.invoice_value : parseFloat(String(g.invoice_value || 0)) || 0;
      totalGross += gw;
      totalValue += iv;
    });
    return (
      <tbody>
        {aiGoods.map((g, idx) => (
          <tr key={idx} className="border-b border-slate-100 bg-emerald-50/30">
            <td className="px-3 py-2.5 text-[13px]">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="size-3 text-emerald-500" />
                {idx + 1}
              </span>
            </td>
            <td className="px-3 py-2.5 text-[13px]">
              <a className="font-medium text-cargo-blue underline-offset-2 hover:underline">
                {g.hs_code || "—"}
              </a>
            </td>
            <td className="px-3 py-2.5 text-[13px]">—</td>
            <td className="px-3 py-2.5 text-[13px]">—</td>
            <td className="px-3 py-2.5 text-[13px]">{g.brand_model || "—"}</td>
            <td className="px-3 py-2.5 text-[13px]">{(g.name || "").slice(0, 80)}</td>
            <td className="px-3 py-2.5 text-[13px]">{g.currency || "—"}</td>
          </tr>
        ))}
        <tr className="bg-slate-50 font-semibold text-slate-700">
          <td colSpan={4} className="px-3 py-2.5 text-right text-[13px]">
            Jami brutto vazni: <span className="ml-2">{totalGross.toFixed(2)}</span>
          </td>
          <td colSpan={3} className="px-3 py-2.5 text-right text-[13px]">
            Jami faktura qiymati: <span className="ml-2">{totalValue.toFixed(2)}</span>
          </td>
        </tr>
      </tbody>
    );
  }

  return (
    <tbody>
      {STEP3_GOODS.map((g) => (
        <tr key={g.no} className="border-b border-slate-100">
          <td className="px-3 py-2.5 text-[13px]">{g.no}</td>
          <td className="px-3 py-2.5 text-[13px]">
            <a className="font-medium text-cargo-blue underline-offset-2 hover:underline">
              {g.hs}
            </a>
          </td>
          <td className="px-3 py-2.5 text-[13px]">{g.toifa}</td>
          <td className="px-3 py-2.5 text-[13px]">{g.guruh}</td>
          <td className="px-3 py-2.5 text-[13px]">{g.brand}</td>
          <td className="px-3 py-2.5 text-[13px]">{g.name}</td>
          <td className="px-3 py-2.5 text-[13px]">{g.currency}</td>
        </tr>
      ))}
      <tr className="bg-slate-50 font-semibold text-slate-700">
        <td colSpan={4} className="px-3 py-2.5 text-right text-[13px]">
          Jami brutto vazni: <span className="ml-2">16 330.00</span>
        </td>
        <td colSpan={3} className="px-3 py-2.5 text-right text-[13px]">
          Jami faktura qiymati: <span className="ml-2">49 680.00</span>
        </td>
      </tr>
    </tbody>
  );
}

function GoodsTablePagination() {
  const { state } = useFormStore();
  const count = state.goods?.length ?? 0;
  if (count > 0) {
    return <TablePagination info={`(1- ${count}) ${count} ta ma'lumot (AI to'ldirgan)`} pages={1} />;
  }
  return <TablePagination info="(1- 1) 1 ta ma'lumot topildi." pages={1} />;
}

export function Step3Cargo() {
  return (
    <CargoTabs
      tabs={[
        { label: "Yuk kuzatuv hujjatlari", content: <CargoDocsTab /> },
        { label: "Tovar to‘g‘risidagi ma‘lumotlar", content: <GoodsTab /> },
      ]}
    />
  );
}
