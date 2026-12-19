"use client";

import { Info } from "lucide-react";
import { CargoTabs } from "@/components/wizard/cargo-tabs";
import {
  TextField,
  SelectField,
  FieldLabel,
  RadioOption,
} from "@/components/wizard/fields";
import { RadioGroup } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { PERSON_COUNTRIES } from "@/lib/options";

function PersonTypeToggle({ name }: { name: string }) {
  return (
    <div>
      <FieldLabel>Yuridik yoki jismoniy shaxs</FieldLabel>
      <RadioGroup defaultValue="yuridik" className="flex items-center gap-6">
        <RadioOption name={name} value="yuridik" label="Yuridik shaxs" />
        <RadioOption name={name} value="jismoniy" label="Jismoniy shaxs" />
      </RadioGroup>
    </div>
  );
}

function CarrierTab() {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      <PersonTypeToggle name="carrier-type" />
      <SelectField
        label="Ro‘yxatga olingan davlat"
        options={PERSON_COUNTRIES}
        fieldKey="carrier.country"
      />
      <TextField label="STIR" placeholder="STIR raqami" fieldKey="carrier.tax_id" />
      <TextField label="Tashuvchi nomi" placeholder="Tashkilot nomi" fieldKey="carrier.name" />
      <TextField label="Telefon raqami" placeholder="+998..." fieldKey="carrier.phone" />
      <TextField label="Elektron pochta" placeholder="email@example.com" fieldKey="carrier.email" />
    </div>
  );
}

function TransportTab() {
  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-3">
        <TextField label="Davlat raqami" placeholder="01A123BC" fieldKey="transport.plate" />
        <SelectField
          label="Ro‘yxatdan o‘tgan mamlakat"
          options={PERSON_COUNTRIES}
          fieldKey="transport.country"
        />
        <TextField label="Modeli va markasi" placeholder="MAN TGX" fieldKey="transport.make_model" />
        <TextField label="VIN raqami" placeholder="WMA..." fieldKey="transport.vin" />
        <TextField label="Yuksiz vazni (kg)" placeholder="0" type="number" fieldKey="transport.unladen_mass_kg" />
        <TextField label="Dvigatel quvvati (ot kuchi)" placeholder="0" type="number" fieldKey="transport.engine_power_hp" />
        <TextField label="Ishlab chiqarilgan yili" placeholder="2026" type="number" fieldKey="transport.year" />
        <TextField label="Tirkama va konteyner raqami" placeholder="—" fieldKey="transport.trailer_plate" />
      </div>
      <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 p-3">
        <Checkbox id="no-permit" />
        <Label htmlFor="no-permit" className="text-[13.5px] font-normal text-slate-600">
          Tashish uchun ruxsatnoma talab etilmaydi
        </Label>
        <Info className="ml-auto size-4 text-cargo-blue" />
      </div>
    </div>
  );
}

function DriverTab() {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      <SelectField
        label="Fuqaroligi"
        options={PERSON_COUNTRIES}
        fieldKey="driver.citizenship"
      />
      <TextField label="JShShIR" placeholder="14 xonali raqam" fieldKey="driver.jshshir" />
      <TextField label="Pasport seriyasi va raqami" placeholder="AA1234567" fieldKey="driver.passport_number" />
      <TextField label="Familiyasi" placeholder="Familiya" fieldKey="driver.last_name" />
      <TextField label="Ismi" placeholder="Ism" fieldKey="driver.first_name" />
      <TextField label="Telefon raqami" placeholder="+998..." fieldKey="driver.phone" />
      <TextField label="Manzili" placeholder="Yashash manzili" className="md:col-span-3" fieldKey="driver.address" />
    </div>
  );
}

export function Step2Transport() {
  return (
    <CargoTabs
      tabs={[
        { label: "Tashuvchi ma‘lumotlari", content: <CarrierTab /> },
        { label: "Transport to‘g‘risida ma‘lumotlar", content: <TransportTab /> },
        { label: "Haydovchi ma‘lumotlari", content: <DriverTab /> },
      ]}
    />
  );
}
