"use client";

import { useT } from "@/i18n/i18n-provider";
import { useMemo, useRef, useState } from "react";
import {
  FolderOpen,
  FileText,
  Plus,
  Pencil,
  Trash2,
  Download,
  Loader2,
  Sparkles,
  X,
  Paperclip,
} from "lucide-react";
import { CargoTabs } from "@/components/wizard/cargo-tabs";
import { TnvedSearch } from "@/components/wizard/tnved-search";
import type { TnvedRow } from "@/lib/tnved-mock";
import { FieldLabel, SelectField, TextField, selectItems, type Option } from "@/components/wizard/fields";
import { useFormStore, useFormField, type AdditionalDoc, type GoodsRow } from "@/lib/form-store";
import { useDraftSync } from "@/components/wizard/draft-sync";
import {
  TableControls,
  SortTh,
  TablePagination,
  FxWidget,
  paginate,
} from "@/components/wizard/data-table-shell";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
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
  currencyCode,
  optionLabel,
} from "@/lib/options";
import { attachmentUrl, deleteAttachment, uploadAttachment } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const uid = () => Math.random().toString(36).slice(2, 10);

const toNum = (v: unknown): number => {
  if (v === null || v === undefined || v === "") return 0;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

const fmtSize = (b?: number) =>
  b === undefined ? "" : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;

const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.tif,.tiff,.bmp,.doc,.docx,.xls,.xlsx,.txt,.csv,.zip";

/** Faylni tanlab, qoralamaga biriktirish (qoralama bo'lmasa — avval yaratiladi). */
function useAttach() {
  const { ensureDraft } = useDraftSync();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function attach(file: File) {
    setBusy(true);
    setError(null);
    try {
      const id = await ensureDraft();
      return await uploadAttachment(file, id);
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { attach, busy, error };
}

/** SMR/Invoys maydoni: papka tugmasi faylni biriktiradi va "Qo'shimcha hujjatlar"ga qo'shadi. */
function DocNumberField({
  fieldKey,
  dateKey,
  label,
  docType,
}: {
  fieldKey: string;
  dateKey: string;
  label: string;
  docType: string;
}) {
  const { value, setValue, meta } = useFormField(fieldKey);
  const { getField, addDoc, state } = useFormStore();
  const { attach, busy, error } = useAttach();
  const { readOnly } = useDraftSync();
  const inputRef = useRef<HTMLInputElement>(null);
  const autoFilled = !!meta?.auto_filled;
  const t = useT();
  const attachedCount = state.docs.filter((d) => d.type === docType && d.attachment_id).length;

  async function onFile(file: File | undefined) {
    if (!file) return;
    const a = await attach(file);
    if (!a) return;
    addDoc({
      id: uid(),
      type: docType,
      type_label: optionLabel(DOC_TYPES, docType),
      number: value,
      date: getField(dateKey),
      attachment_id: a.id,
      file_name: a.original_name,
      file_size: a.size_bytes,
    });
  }

  return (
    <div>
      <FieldLabel autoFilled={autoFilled}>{t(label)}</FieldLabel>
      <div className="flex gap-2">
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className={autoFilled ? "border-emerald-300 bg-emerald-50/40" : ""}
        />
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={busy || readOnly}
          onClick={() => inputRef.current?.click()}
          title={t("Hujjat faylini biriktirish")}
          aria-label={t("Hujjat faylini biriktirish")}
          className="relative grid size-10 shrink-0 place-items-center rounded-md border border-cargo-blue/30 text-cargo-blue transition hover:bg-cargo-blue/10 disabled:opacity-50"
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : <FolderOpen className="size-5" />}
          {attachedCount > 0 && (
            <span className="absolute -right-1.5 -top-1.5 grid size-4 place-items-center rounded-full bg-cargo-green text-[10px] font-bold text-white">
              {attachedCount}
            </span>
          )}
        </button>
      </div>
      {autoFilled && meta?.source_file && (
        <p className="mt-1 text-[11px] text-emerald-600/80">AI: {meta.source_file}</p>
      )}
      {error && <p className="mt-1 text-[11px] text-red-600">{t(error)}</p>}
    </div>
  );
}

/* ============ Tab 1: Yuk kuzatuv hujjatlari ============ */
function CargoDocsTab() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <DocNumberField fieldKey="cargo_docs.smr_number" dateKey="cargo_docs.smr_date" label="SMR raqami" docType="smr" />
        <TextField label="SMR sanasi" placeholder="dd.mm.yyyy" fieldKey="cargo_docs.smr_date" />
        <DocNumberField
          fieldKey="cargo_docs.invoice_number"
          dateKey="cargo_docs.invoice_date"
          label="Invoys raqami"
          docType="invoice"
        />
        <TextField label="Invoys sanasi" placeholder="dd.mm.yyyy" fieldKey="cargo_docs.invoice_date" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <SelectField label="Yetkazib berish sharti" options={DELIVERY_TERMS} fieldKey="cargo_docs.delivery_terms" />
        <TextField label="Yetkazib berish joyi" placeholder="TOSHKENT" fieldKey="cargo_docs.delivery_place" />
        <TextField label="Joylar soni" placeholder="0" type="number" fieldKey="cargo_docs.packages_count" />
        <TextField label="Mah. v-lari (kg)" placeholder="0.00" type="number" fieldKey="cargo_docs.weight_kg" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <TextField label="Yuk jo‘natuvchi" placeholder="Tashkilot nomi" fieldKey="cargo_docs.sender" />
        <TextField label="Yuk qabul qiluvchi" placeholder="Tashkilot nomi" fieldKey="cargo_docs.receiver" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SelectField label="Manzil bojxona posti" options={DEST_POSTS} fieldKey="cargo_docs.dest_post" />
        <SelectField
          label="Yuk tushiriladigan bojxona ombori"
          options={WAREHOUSES}
          placeholder="Hech narsa tanlanmagan"
          fieldKey="cargo_docs.warehouse"
        />
      </div>

      <AdditionalDocs />
    </div>
  );
}

/** Qo'shimcha hujjatlar: qo'shish formasi + jadval. */
function AdditionalDocs() {
  const t = useT();
  const { state, addDoc, removeDoc } = useFormStore();
  const { readOnly } = useDraftSync();
  const { attach, busy, error } = useAttach();
  const [type, setType] = useState<string | null>(null);
  const [number, setNumber] = useState("");
  const [date, setDate] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [rows, setRows] = useState(10);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return state.docs;
    return state.docs.filter((d) =>
      [d.type_label, d.number, d.date, d.file_name].some((v) => v?.toLowerCase().includes(q)),
    );
  }, [state.docs, query]);
  const pg = paginate(filtered, page, rows);

  async function add() {
    if (!type) {
      setFormError("Hujjat turini tanlang");
      return;
    }
    if (!number.trim() && !file) {
      setFormError("Hujjat raqamini kiriting yoki fayl biriktiring");
      return;
    }
    setFormError(null);
    const doc: AdditionalDoc = {
      id: uid(),
      type,
      type_label: optionLabel(DOC_TYPES, type),
      number: number.trim(),
      date: date.trim(),
    };
    if (file) {
      const a = await attach(file);
      if (!a) return;
      doc.attachment_id = a.id;
      doc.file_name = a.original_name;
      doc.file_size = a.size_bytes;
    }
    addDoc(doc);
    setType(null);
    setNumber("");
    setDate("");
    setFile(null);
  }

  async function remove(d: AdditionalDoc) {
    removeDoc(d.id);
    if (d.attachment_id) await deleteAttachment(d.attachment_id).catch(() => undefined);
  }

  return (
    <div className="pt-2">
      <div className="mb-4 flex items-center justify-center gap-2 border-b border-slate-200 pb-2">
        <h3 className="text-center font-semibold text-slate-700">{t("Qo‘shimcha hujjatlar")}</h3>
      </div>

      {!readOnly && (
        <div className="grid items-end gap-4 md:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1.3fr_auto]">
          <div>
            <FieldLabel>{t("Hujjat turi")}</FieldLabel>
            <Select value={type} onValueChange={(v) => setType((v as string | null) ?? null)} items={selectItems(DOC_TYPES, t)}>
              <SelectTrigger className="w-full" data-testid="doc-type">
                <SelectValue placeholder={t("Hech narsa tanlanmagan")} />
              </SelectTrigger>
              <SelectContent>
                {DOC_TYPES.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {t(o.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <FieldLabel>{t("Hujjat raqami")}</FieldLabel>
            <Input value={number} onChange={(e) => setNumber(e.target.value)} data-testid="doc-number" />
          </div>
          <div>
            <FieldLabel>{t("Hujjat sanasi")}</FieldLabel>
            <Input placeholder="dd.mm.yyyy" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <FieldLabel>{t("Hujjat fayli")}</FieldLabel>
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPT}
              hidden
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex h-9 w-full items-center overflow-hidden rounded-md border border-slate-200 text-left"
            >
              <span className="flex min-w-0 flex-1 items-center gap-1.5 px-3 text-[13px] text-slate-500">
                <FileText className="size-4 shrink-0 text-cargo-red" />
                <span className="truncate">{file ? file.name : t("Faylni biriktiring")}</span>
              </span>
              <span className="bg-slate-100 px-4 py-2 text-[13px] font-medium text-slate-600">{t("Tanlang...")}</span>
            </button>
          </div>
          <Button
            type="button"
            onClick={() => void add()}
            disabled={busy}
            className="h-9 gap-1.5 bg-cargo-blue hover:bg-cargo-blue-600"
            data-testid="doc-add"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            {t("Qo‘shish")}
          </Button>
        </div>
      )}
      {(formError || error) && <p className="mt-2 text-[12.5px] text-red-600">{t(formError ?? error ?? "")}</p>}

      <div className="mt-5">
        <TableControls rows={rows} onRows={(n) => (setRows(n), setPage(1))} query={query} onQuery={(q) => (setQuery(q), setPage(1))} />
        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <SortTh className="w-12">№</SortTh>
                <SortTh>{t("Hujjat turi")}</SortTh>
                <SortTh>{t("Hujjat raqami")}</SortTh>
                <SortTh>{t("Hujjat sanasi")}</SortTh>
                <SortTh>{t("Fayl")}</SortTh>
                <SortTh className="w-20 text-center">{t("O‘chirish")}</SortTh>
              </tr>
            </thead>
            <tbody>
              {pg.slice.length === 0 && (
                <tr>
                  <td colSpan={6} className="bg-slate-50 py-3 text-center text-[13px] text-slate-400">
                    {t("Jadval bo‘sh")}
                  </td>
                </tr>
              )}
              {pg.slice.map((d, i) => (
                <tr key={d.id} className="border-b border-slate-100 text-[13px]" data-testid="doc-row">
                  <td className="px-3 py-2.5">{pg.start + i + 1}</td>
                  <td className="px-3 py-2.5">{t(d.type_label ?? optionLabel(DOC_TYPES, d.type))}</td>
                  <td className="px-3 py-2.5">{d.number || "—"}</td>
                  <td className="px-3 py-2.5">{d.date || "—"}</td>
                  <td className="px-3 py-2.5">
                    {d.attachment_id ? (
                      <a
                        href={attachmentUrl(d.attachment_id)}
                        className="inline-flex items-center gap-1.5 text-cargo-blue hover:underline"
                      >
                        <Paperclip className="size-3.5" />
                        <span className="max-w-[220px] truncate">{d.file_name}</span>
                        <span className="text-slate-400">{fmtSize(d.file_size)}</span>
                        <Download className="size-3.5" />
                      </a>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => void remove(d)}
                      aria-label={t("O‘chirish")}
                      className="rounded p-1 text-cargo-red transition hover:bg-red-50 disabled:opacity-40"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TablePagination
          info={filtered.length ? t("{a}–{b} / {n} ta hujjat", { a: pg.start + 1, b: pg.start + pg.slice.length, n: filtered.length }) : t("ma’lumot topilmadi")}
          page={pg.page}
          pages={pg.pages}
          onPage={setPage}
        />
      </div>
    </div>
  );
}

/** TN VED o'lchov birligi nomi → UNITS qiymati. */
const UNIT_MAP: Record<string, string> = { dona: "796", kg: "166", m: "006", litr: "112", l: "112", t: "168" };

const EMPTY_GOOD: GoodsRow = {};

/** Kichik Select (tovar muharriri uchun — formaga emas, mahalliy holatga ulangan). */
function MiniSelect({
  label,
  options,
  value,
  onChange,
  testId,
}: {
  label: string;
  options: Option[];
  value?: string;
  onChange: (v: string) => void;
  testId?: string;
}) {
  const t = useT();
  return (
    <div>
      <FieldLabel>{t(label)}</FieldLabel>
      <Select value={value || null} onValueChange={(v) => onChange((v as string | null) ?? "")} items={selectItems(options, t)}>
        <SelectTrigger className="w-full" data-testid={testId}>
          <SelectValue placeholder={t("Hech narsa tanlanmagan")} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.flag ? `${o.flag} ` : ""}
              {t(o.label)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function MiniInput({
  label,
  value,
  onChange,
  type = "text",
  testId,
}: {
  label: string;
  value?: string | number;
  onChange: (v: string) => void;
  type?: string;
  testId?: string;
}) {
  const t = useT();
  return (
    <div>
      <FieldLabel>{t(label)}</FieldLabel>
      <Input type={type} value={value ?? ""} onChange={(e) => onChange(e.target.value)} data-testid={testId} />
    </div>
  );
}

/* ============ Tab 2: Tovar to'g'risidagi ma'lumotlar ============ */
function GoodsTab() {
  const t = useT();
  const { state, addGood, updateGood, removeGood } = useFormStore();
  const { readOnly } = useDraftSync();
  const [draft, setDraft] = useState<GoodsRow>(EMPTY_GOOD);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof GoodsRow) => (v: string) => setDraft((d) => ({ ...d, [k]: v }));

  function handleSelect(row: TnvedRow) {
    setDraft((d) => ({
      ...d,
      hs_code: row.id,
      name: d.name?.trim() ? d.name : row.name,
      unit: UNIT_MAP[row.unit1] ?? d.unit,
    }));
  }

  function save() {
    if (!draft.hs_code?.trim() && !draft.name?.trim()) {
      setError("TIF TN kodi yoki tovar nomini kiriting");
      return;
    }
    setError(null);
    const clean = { ...draft };
    delete clean.ai;
    if (editIndex !== null) updateGood(editIndex, clean);
    else addGood(clean);
    setDraft(EMPTY_GOOD);
    setEditIndex(null);
  }

  function edit(i: number) {
    setDraft(state.goods[i]);
    setEditIndex(i);
    setError(null);
  }

  function cancel() {
    setDraft(EMPTY_GOOD);
    setEditIndex(null);
    setError(null);
  }

  return (
    <div className="space-y-5">
      {!readOnly && (
        <div className={cn("space-y-4 rounded-lg border p-4", editIndex !== null ? "border-cargo-blue/40 bg-cargo-blue/[0.03]" : "border-slate-200")}>
          {editIndex !== null && (
            <p className="text-[13px] font-semibold text-cargo-blue">
              {t("{n}-tovar tahrirlanmoqda", { n: editIndex + 1 })}
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <FieldLabel>{t("TIF TN kodi")}</FieldLabel>
              <TnvedSearch value={draft.hs_code ?? ""} onChange={set("hs_code")} onSelect={handleSelect} />
            </div>
            <MiniSelect label="Tovar toifasi" options={TOVAR_TOIFA} value={draft.category} onChange={set("category")} />
            <MiniSelect label="Tovar guruhi" options={TOVAR_GURUH} value={draft.group} onChange={set("group")} />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_1fr_auto]">
            <div>
              <FieldLabel>{t("Tovarning brendi, modeli va savdo belgisi.")}</FieldLabel>
              <Textarea
                rows={3}
                placeholder={t("Tovarning brendi, modeli va savdo belgisi.")}
                value={draft.brand_model ?? ""}
                onChange={(e) => set("brand_model")(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>{t("Tovar nomi va tafsiloti")}</FieldLabel>
              <Textarea
                rows={3}
                placeholder={t("Tovar nomi va tafsiloti")}
                value={draft.name ?? ""}
                onChange={(e) => set("name")(e.target.value)}
                data-testid="good-name"
              />
            </div>
            <FxWidget />
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <MiniSelect label="Ishlab chiqarilgan mamlakat" options={COUNTRIES_ORIGIN} value={draft.country_origin} onChange={set("country_origin")} />
            <MiniSelect label="Qadoq turi" options={PACK_TYPES} value={draft.pack_type} onChange={set("pack_type")} />
            <MiniSelect label="O‘lchov birligi" options={UNITS} value={draft.unit} onChange={set("unit")} />
            <MiniInput label="Miqdori" type="number" value={draft.quantity} onChange={set("quantity")} testId="good-qty" />
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <MiniInput label="Brutto vazni" type="number" value={draft.gross_weight} onChange={set("gross_weight")} testId="good-gross" />
            <MiniInput label="Netto vazni" type="number" value={draft.net_weight} onChange={set("net_weight")} />
            <MiniInput label="Faktura qiymati" type="number" value={draft.invoice_value} onChange={set("invoice_value")} testId="good-value" />
            <MiniSelect label="Valyuta turi" options={CURRENCIES} value={draft.currency} onChange={set("currency")} testId="good-currency" />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {error && <p className="mr-auto text-[12.5px] text-red-600">{t(error)}</p>}
            {(editIndex !== null || Object.keys(draft).length > 0) && (
              <Button type="button" variant="outline" onClick={cancel} className="gap-1.5">
                <X className="size-4" /> {editIndex !== null ? t("Bekor qilish") : t("Tozalash")}
              </Button>
            )}
            <Button type="button" onClick={save} className="gap-1.5 bg-cargo-blue hover:bg-cargo-blue-600" data-testid="good-save">
              {editIndex !== null ? <Pencil className="size-4" /> : <Plus className="size-4" />}
              {editIndex !== null ? t("Saqlash") : t("Tovarni qo‘shish")}
            </Button>
          </div>
        </div>
      )}

      <GoodsTable onEdit={edit} onRemove={(i) => (removeGood(i), editIndex === i && cancel())} editIndex={editIndex} readOnly={readOnly} />
    </div>
  );
}

function GoodsTable({
  onEdit,
  onRemove,
  editIndex,
  readOnly,
}: {
  onEdit: (i: number) => void;
  onRemove: (i: number) => void;
  editIndex: number | null;
  readOnly: boolean;
}) {
  const t = useT();
  const { state } = useFormStore();
  const [rows, setRows] = useState(15);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const indexed = useMemo(() => state.goods.map((g, i) => ({ g, i })), [state.goods]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return indexed;
    return indexed.filter(({ g }) => [g.hs_code, g.name, g.brand_model].some((v) => v?.toLowerCase().includes(q)));
  }, [indexed, query]);
  const pg = paginate(filtered, page, rows);

  const totals = useMemo(() => {
    let gross = 0;
    let net = 0;
    const byCur: Record<string, number> = {};
    for (const g of state.goods) {
      gross += toNum(g.gross_weight);
      net += toNum(g.net_weight);
      const v = toNum(g.invoice_value);
      if (v) {
        const c = currencyCode(g.currency) || "?";
        byCur[c] = (byCur[c] ?? 0) + v;
      }
    }
    return { gross, net, byCur };
  }, [state.goods]);

  return (
    <div className="pt-2">
      <TableControls rows={rows} onRows={(n) => (setRows(n), setPage(1))} query={query} onQuery={(q) => (setQuery(q), setPage(1))} />
      <div className="overflow-x-auto rounded-md border border-slate-200">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <SortTh className="w-10">№</SortTh>
              <SortTh>{t("TIF TN kodi")}</SortTh>
              <SortTh>{t("Tovar nomi va tafsiloti")}</SortTh>
              <SortTh>{t("Brend / model")}</SortTh>
              <SortTh>{t("Mamlakat")}</SortTh>
              <SortTh className="text-right">{t("Miqdori")}</SortTh>
              <SortTh className="text-right">{t("Brutto")}</SortTh>
              <SortTh className="text-right">{t("Netto")}</SortTh>
              <SortTh className="text-right">{t("Qiymati")}</SortTh>
              {!readOnly && <SortTh className="w-20" />}
            </tr>
          </thead>
          <tbody>
            {pg.slice.length === 0 && (
              <tr>
                <td colSpan={10} className="bg-slate-50 py-3 text-center text-[13px] text-slate-400">
                  {state.goods.length ? t("ma’lumot topilmadi") : t("Tovarlar hali qo‘shilmagan")}
                </td>
              </tr>
            )}
            {pg.slice.map(({ g, i }) => {
              const origin = COUNTRIES_ORIGIN.find((c) => c.value === g.country_origin);
              const unit = optionLabel(UNITS, g.unit);
              return (
                <tr
                  key={i}
                  data-testid="good-row"
                  className={cn(
                    "border-b border-slate-100 text-[13px]",
                    g.ai && "bg-emerald-50/30",
                    editIndex === i && "bg-cargo-blue/5",
                  )}
                >
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center gap-1">
                      {g.ai && <Sparkles className="size-3 text-emerald-500" />}
                      {i + 1}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-medium text-cargo-blue">{g.hs_code || "—"}</td>
                  <td className="max-w-[280px] px-3 py-2.5">
                    <span className="line-clamp-2">{g.name || "—"}</span>
                  </td>
                  <td className="px-3 py-2.5">{g.brand_model || "—"}</td>
                  <td className="px-3 py-2.5">{origin ? `${origin.flag} ${t(origin.label)}` : g.country_origin || "—"}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {g.quantity !== undefined && g.quantity !== "" ? `${formatNumber(toNum(g.quantity))} ${t(unit)}` : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{g.gross_weight ? formatNumber(toNum(g.gross_weight)) : "—"}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{g.net_weight ? formatNumber(toNum(g.net_weight)) : "—"}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {g.invoice_value ? `${formatNumber(toNum(g.invoice_value))} ${currencyCode(g.currency)}` : "—"}
                  </td>
                  {!readOnly && (
                    <td className="px-2 py-2.5">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(i)}
                          aria-label={t("Tahrirlash")}
                          className="rounded p-1 text-cargo-blue transition hover:bg-cargo-blue/10"
                        >
                          <Pencil className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemove(i)}
                          aria-label={t("O‘chirish")}
                          className="rounded p-1 text-cargo-red transition hover:bg-red-50"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
            {state.goods.length > 0 && (
              <tr className="bg-slate-50 font-semibold text-slate-700" data-testid="goods-totals">
                <td colSpan={6} className="px-3 py-2.5 text-right text-[13px]">
                  {t("Jami")}:
                </td>
                <td className="px-3 py-2.5 text-right text-[13px] tabular-nums">{formatNumber(totals.gross)}</td>
                <td className="px-3 py-2.5 text-right text-[13px] tabular-nums">{formatNumber(totals.net)}</td>
                <td className="px-3 py-2.5 text-right text-[13px] tabular-nums">
                  {Object.entries(totals.byCur)
                    .map(([c, v]) => `${formatNumber(v)} ${c}`)
                    .join(" + ") || "—"}
                </td>
                {!readOnly && <td />}
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <TablePagination
        info={filtered.length ? t("{a}–{b} / {n} ta tovar", { a: pg.start + 1, b: pg.start + pg.slice.length, n: filtered.length }) : t("ma’lumot topilmadi")}
        page={pg.page}
        pages={pg.pages}
        onPage={setPage}
      />
    </div>
  );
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
