"use client";

import { useT } from "@/i18n/i18n-provider";
import { CargoTabs } from "@/components/wizard/cargo-tabs";
import { TextField, SelectField, RadioField, CheckboxField } from "@/components/wizard/fields";
import { PERSON_COUNTRIES, PERSON_TYPES } from "@/lib/options";
import { useFormField } from "@/lib/form-store";

function PersonTypeToggle({ name, fieldKey }: { name: string; fieldKey: string }) {
  return (
    <RadioField
      label="Yuridik yoki jismoniy shaxs"
      name={name}
      fieldKey={fieldKey}
      options={PERSON_TYPES}
    />
  );
}

function CarrierTab() {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      <PersonTypeToggle name="carrier-type" fieldKey="carrier.person_type" />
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
      <CheckboxField label="Tashish uchun ruxsatnoma talab etilmaydi" fieldKey="transport.no_permit" />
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

function BrokerTab() {
  const t = useT();
  const { value: declarant } = useFormField("declarant_type");
  return (
    <div className="space-y-4">
      {declarant !== "broker" && (
        <p className="rounded-lg bg-slate-50 px-4 py-2.5 text-[13px] text-slate-500">
          {t("Broker ma’lumotlari deklarant «Broker» bo‘lganda to‘ldiriladi (1-qadam).")}
        </p>
      )}
      <div className="grid gap-5 md:grid-cols-3">
        <PersonTypeToggle name="broker-type" fieldKey="broker.person_type" />
        <SelectField label="Ro‘yxatga olingan davlat" options={PERSON_COUNTRIES} fieldKey="broker.country" />
        <TextField label="STIR" placeholder="STIR raqami" fieldKey="broker.tax_id" />
        <TextField label="Broker nomi" placeholder="Tashkilot nomi" fieldKey="broker.name" />
        <TextField label="Telefon raqami" placeholder="+998..." fieldKey="broker.phone" />
        <TextField label="Elektron pochta" placeholder="email@example.com" fieldKey="broker.email" />
      </div>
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
        { label: "Broker ma‘lumotlari", content: <BrokerTab /> },
      ]}
    />
  );
}
