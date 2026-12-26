"use client";

import { useMemo } from "react";
import { AlertTriangle } from "lucide-react";
import { useT } from "@/i18n/i18n-provider";
import { CargoTabs } from "@/components/wizard/cargo-tabs";
import { TextField, SelectField, CheckboxField } from "@/components/wizard/fields";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { KAFOLAT_TYPES, currencyCode } from "@/lib/options";
import { useFormStore } from "@/lib/form-store";
import { toUzs, useFxRates } from "@/hooks/use-fx-rates";
import { formatNumber } from "@/lib/format";

/**
 * Yig'im stavkalari — TAXMINIY. Rasmiy stavkalar (Vazirlar Mahkamasi qarori) tasdiqlangach
 * shu yerda yangilanadi.
 */
export const FEE_RULES = {
  clearanceRate: 0.002, // bojxona rasmiylashtiruvi yig'imi — bojxona qiymatining 0,2 %
  transitFixedUzs: 180_000, // tranzit uchun bojxona yig'imi (har deklaratsiya)
};

function KafolatTab() {
  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-3">
        <SelectField label="Kafolat turini tanlang" options={KAFOLAT_TYPES} fieldKey="guarantee.type" />
        <TextField label="Qo‘shimcha raqami" placeholder="—" fieldKey="guarantee.extra_number" />
      </div>
      <CheckboxField label="Diplomatik yuk" fieldKey="guarantee.diplomatic" />
    </div>
  );
}

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

/** Tovarlar qiymati (so'mda) va yig'imlar hisobi. */
export function useFees() {
  const { state, getField } = useFormStore();
  const { data: fx, error: fxError } = useFxRates();
  return useMemo(() => {
    const byCur: Record<string, number> = {};
    let uzs = 0;
    let unconverted = 0;
    let weight = 0;
    for (const g of state.goods) {
      weight += num(g.gross_weight);
      const v = num(g.invoice_value);
      if (!v) continue;
      const code = currencyCode(g.currency) || "?";
      byCur[code] = (byCur[code] ?? 0) + v;
      const conv = toUzs(v, g.currency, fx);
      if (conv === null) unconverted += 1;
      else uzs += conv;
    }
    if (!weight) weight = num(getField("cargo_docs.weight_kg"));
    const diplomatic = getField("guarantee.diplomatic") === "ha";
    const clearance = diplomatic ? 0 : Math.round(uzs * FEE_RULES.clearanceRate);
    const transit = diplomatic ? 0 : FEE_RULES.transitFixedUzs;
    return {
      byCur,
      uzs,
      weight,
      unconverted,
      diplomatic,
      fxLoaded: !!fx,
      fxError,
      rows: [
        {
          name: "Bojxona rasmiylashtiruvi yig‘imi",
          base: Object.entries(byCur)
            .map(([c, v]) => `${formatNumber(v)} ${c}`)
            .join(" + "),
          rate: `${(FEE_RULES.clearanceRate * 100).toLocaleString("ru-RU")}%`,
          sum: clearance,
        },
        {
          name: "Tranzit uchun bojxona yig‘imi",
          base: weight ? `${formatNumber(weight)} kg` : "—",
          rate: "—",
          sum: transit,
        },
      ],
      total: clearance + transit,
    };
  }, [state.goods, getField, fx, fxError]);
}

function FeesTab() {
  const t = useT();
  const fees = useFees();
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-lg bg-amber-50 px-4 py-2.5 text-[13px] text-amber-800">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <span>
          {t("Taxminiy hisob: tovarlar qiymati Markaziy bank kursida so‘mga aylantiriladi. Rasmiy stavkalar bilan farq qilishi mumkin.")}
        </span>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="w-12">№</TableHead>
              <TableHead>{t("Yig‘im turi")}</TableHead>
              <TableHead>{t("Asos")}</TableHead>
              <TableHead className="text-center">{t("Stavka")}</TableHead>
              <TableHead className="text-right">{t("Summa")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {fees.rows.map((f, i) => (
              <TableRow key={f.name}>
                <TableCell>{i + 1}</TableCell>
                <TableCell>{t(f.name)}</TableCell>
                <TableCell>{f.base || "—"}</TableCell>
                <TableCell className="text-center">{f.rate}</TableCell>
                <TableCell className="text-right font-medium tabular-nums" data-testid={`fee-${i}`}>
                  {formatNumber(f.sum, 0)} {t("so‘m")}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {fees.unconverted > 0 && (
        <p className="text-[12.5px] text-amber-700">
          {fees.fxError
            ? t("Valyuta kurslari olinmadi — qiymat hisobga kirmadi.")
            : t("{n} ta tovar qiymati so‘mga aylantirilmadi (valyuta ko‘rsatilmagan yoki kurs topilmadi).", { n: fees.unconverted })}
        </p>
      )}
      {fees.diplomatic && <p className="text-[12.5px] text-slate-500">{t("Diplomatik yuk — yig‘imlar olinmaydi.")}</p>}
      <div className="flex justify-end rounded-lg bg-cargo-blue/5 px-5 py-3 text-sm">
        {t("Jami to‘lov")}:{" "}
        <b className="ml-2 text-cargo-blue" data-testid="fee-total">
          {formatNumber(fees.total, 0)} {t("so‘m")}
        </b>
      </div>
    </div>
  );
}

export function Step4Guarantee() {
  return (
    <CargoTabs
      tabs={[
        { label: "Kafolat", content: <KafolatTab /> },
        { label: "Yig‘imlar", content: <FeesTab /> },
      ]}
    />
  );
}
