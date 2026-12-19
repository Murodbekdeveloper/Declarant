"use client";

import { CargoTabs } from "@/components/wizard/cargo-tabs";
import { TextField, SelectField } from "@/components/wizard/fields";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { KAFOLAT_TYPES } from "@/lib/options";

function KafolatTab() {
  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-3">
        <SelectField label="Kafolat turini tanlang" options={KAFOLAT_TYPES} defaultValue="2" />
        <TextField label="Qo‘shimcha raqami" placeholder="—" />
      </div>
      <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 p-3">
        <Checkbox id="diplo" />
        <Label htmlFor="diplo" className="text-[13.5px] font-normal text-slate-600">
          Diplomatik yuk
        </Label>
      </div>
    </div>
  );
}

const FEES = [
  { name: "Bojxona rasmiylashtiruvi yig‘imi", base: "25 150.00 USD", rate: "0.2%", sum: "640 200 so‘m" },
  { name: "Tranzit uchun bojxona yig‘imi", base: "7 350 kg", rate: "—", sum: "180 000 so‘m" },
];

function FeesTab() {
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="w-12">№</TableHead>
              <TableHead>Yig‘im turi</TableHead>
              <TableHead>Asos</TableHead>
              <TableHead className="text-center">Stavka</TableHead>
              <TableHead className="text-right">Summa</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {FEES.map((f, i) => (
              <TableRow key={f.name}>
                <TableCell>{i + 1}</TableCell>
                <TableCell>{f.name}</TableCell>
                <TableCell>{f.base}</TableCell>
                <TableCell className="text-center">{f.rate}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{f.sum}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="flex justify-end rounded-lg bg-cargo-blue/5 px-5 py-3 text-sm">
        Jami to‘lov: <b className="ml-2 text-cargo-blue">820 200 so‘m</b>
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
