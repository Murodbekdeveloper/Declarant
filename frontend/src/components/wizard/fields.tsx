"use client";

import { useT } from "@/i18n/i18n-provider";
import { Info, Sparkles } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { useFormField } from "@/lib/form-store";

export function FieldLabel({
  children,
  info = false,
  autoFilled = false,
}: {
  children: React.ReactNode;
  /** Izoh matni (sichqoncha bilan ustiga kelganda ko'rinadi). */
  info?: boolean | string;
  autoFilled?: boolean;
}) {
  return (
    <div className="mb-1.5 flex items-center justify-between">
      <Label
        className={cn(
          "text-[13.5px] font-semibold",
          autoFilled ? "text-emerald-700" : "text-slate-700",
        )}
      >
        {autoFilled && <Sparkles className="mr-1 inline size-3.5 text-emerald-500" />}
        {children}
      </Label>
      {typeof info === "string" && info && (
        <span title={info} aria-label={info} className="cursor-help">
          <Info className="size-4 shrink-0 text-cargo-blue" />
        </span>
      )}
    </div>
  );
}

export function TextField({
  label,
  placeholder,
  defaultValue,
  className,
  fieldKey,
  type = "text",
  hint,
}: {
  label: string;
  placeholder?: string;
  defaultValue?: string;
  className?: string;
  fieldKey?: string;
  type?: string;
  hint?: string;
}) {
  // Connected to store if fieldKey given; otherwise uncontrolled.
  if (fieldKey) {
    return (
      <ConnectedTextField
        label={label}
        placeholder={placeholder}
        className={className}
        fieldKey={fieldKey}
        type={type}
        hint={hint}
      />
    );
  }
  return <PlainTextField label={label} placeholder={placeholder} defaultValue={defaultValue} className={className} type={type} />;
}

function PlainTextField({
  label,
  placeholder,
  defaultValue,
  className,
  type,
}: {
  label: string;
  placeholder?: string;
  defaultValue?: string;
  className?: string;
  type?: string;
}) {
  const t = useT();
  return (
    <div className={className}>
      <FieldLabel>{t(label)}</FieldLabel>
      <Input placeholder={placeholder && t(placeholder)} defaultValue={defaultValue} type={type} />
    </div>
  );
}

function ConnectedTextField({
  label,
  placeholder,
  className,
  fieldKey,
  type = "text",
  hint,
}: {
  label: string;
  placeholder?: string;
  className?: string;
  fieldKey: string;
  type?: string;
  hint?: string;
}) {
  const { value, setValue, meta } = useFormField(fieldKey);
  const autoFilled = !!meta?.auto_filled;
  const t = useT();

  return (
    <div className={className}>
      <FieldLabel autoFilled={autoFilled} info={hint && t(hint)}>{t(label)}</FieldLabel>
      <Input
        placeholder={placeholder && t(placeholder)}
        type={type}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className={cn(
          autoFilled && "border-emerald-300 bg-emerald-50/40 focus:border-emerald-400",
        )}
      />
      {autoFilled && meta?.source_file && (
        <p className="mt-1 text-[11px] text-emerald-600/80">
          AI: {meta.source_file}
          {meta.original_value && meta.original_value !== value && (
            <span className="text-slate-500"> · {t("asl")}: {meta.original_value}</span>
          )}
        </p>
      )}
    </div>
  );
}

export type Option = { value: string; label: string; flag?: string; emoji?: string };

/** Variant matni (bayroq/emoji + tarjima qilingan nom). */
function optionText(o: Option, t: (s: string) => string): string {
  const prefix = o.flag ? `${o.flag} ` : o.emoji ? `${o.emoji} ` : "";
  return `${prefix}${t(o.label)}`;
}

/** Select'ga `items` — tanlangan qiymat o'rnida kod emas, nom ko'rinishi uchun. */
export function selectItems(options: Option[], t: (s: string) => string) {
  return options.map((o) => ({ value: o.value, label: optionText(o, t) }));
}

export function SelectField({
  label,
  options,
  defaultValue,
  placeholder = "Tanlang",
  className,
  fieldKey,
  hint,
}: {
  label: string;
  options: Option[];
  defaultValue?: string;
  placeholder?: string;
  className?: string;
  fieldKey?: string;
  hint?: string;
}) {
  if (fieldKey) {
    return (
      <ConnectedSelectField
        label={label}
        options={options}
        placeholder={placeholder}
        className={className}
        fieldKey={fieldKey}
        hint={hint}
      />
    );
  }
  return <PlainSelectField label={label} options={options} defaultValue={defaultValue} placeholder={placeholder} className={className} />;
}

function PlainSelectField({
  label,
  options,
  defaultValue,
  placeholder,
  className,
}: {
  label: string;
  options: Option[];
  defaultValue?: string;
  placeholder: string;
  className?: string;
}) {
  const t = useT();
  return (
    <div className={className}>
      <FieldLabel>{t(label)}</FieldLabel>
      <Select defaultValue={defaultValue} items={selectItems(options, t)}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder={t(placeholder)} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {optionText(o, t)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function ConnectedSelectField({
  label,
  options,
  placeholder = "Tanlang",
  className,
  fieldKey,
  hint,
}: {
  label: string;
  options: Option[];
  placeholder?: string;
  className?: string;
  fieldKey: string;
  hint?: string;
}) {
  const { value, setValue, meta } = useFormField(fieldKey);
  const autoFilled = !!meta?.auto_filled;
  const t = useT();

  return (
    <div className={className}>
      <FieldLabel autoFilled={autoFilled} info={hint && t(hint)}>{t(label)}</FieldLabel>
      {/* null = "tanlanmagan" (Base UI). undefined bo'lsa Select uncontrolled bo'lib qoladi va
          AI to'ldirgan qiymat qadam qayta ochilmaguncha ko'rinmaydi. */}
      <Select
        value={value || null}
        onValueChange={(v) => setValue((v as string | null) ?? "")}
        items={selectItems(options, t)}
      >
        <SelectTrigger
          className={cn(
            "w-full",
            autoFilled && "border-emerald-300 bg-emerald-50/40",
          )}
        >
          <SelectValue placeholder={t(placeholder)} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {optionText(o, t)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {autoFilled && meta?.source_file && (
        <p className="mt-1 text-[11px] text-emerald-600/80">AI: {meta.source_file}</p>
      )}
    </div>
  );
}

/** Ha/Yo'q savoli — `fieldKey` berilsa formaga ulangan ("ha" | "yoq"). */
export function YesNoRow({
  question,
  name,
  fieldKey,
}: {
  question: string;
  name: string;
  fieldKey: string;
}) {
  const t = useT();
  const { value, setValue, meta } = useFormField(fieldKey);
  const autoFilled = !!meta?.auto_filled;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 last:border-0">
      <span className={cn("text-[13.5px]", autoFilled ? "text-emerald-700" : "text-slate-600")}>
        {autoFilled && <Sparkles className="mr-1 inline size-3.5 text-emerald-500" />}
        {t(question)}
      </span>
      <RadioGroup
        value={value || null}
        onValueChange={(v) => setValue((v as string | null) ?? "")}
        className="flex w-auto items-center gap-6"
      >
        <RadioOption name={name} value="ha" label="Ha" />
        <RadioOption name={name} value="yoq" label="Yo‘q" />
      </RadioGroup>
    </div>
  );
}

/** Formaga ulangan radio guruh. */
export function RadioField({
  label,
  name,
  fieldKey,
  options,
  defaultValue,
}: {
  label: string;
  name: string;
  fieldKey: string;
  options: { value: string; label: string }[];
  defaultValue?: string;
}) {
  const t = useT();
  const { value, setValue } = useFormField(fieldKey);
  return (
    <div>
      <FieldLabel info={false}>{t(label)}</FieldLabel>
      <RadioGroup
        value={value || defaultValue || null}
        onValueChange={(v) => setValue((v as string | null) ?? "")}
        className="flex w-auto flex-wrap items-center gap-x-6 gap-y-2 pt-1.5"
      >
        {options.map((o) => (
          <RadioOption key={o.value} name={name} value={o.value} label={o.label} />
        ))}
      </RadioGroup>
    </div>
  );
}

/** Formaga ulangan belgilash katagi ("ha" | ""). */
export function CheckboxField({ label, fieldKey }: { label: string; fieldKey: string }) {
  const t = useT();
  const { value, setValue } = useFormField(fieldKey);
  const id = `cb-${fieldKey.replace(/\W/g, "-")}`;
  return (
    <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 p-3">
      <Checkbox id={id} checked={value === "ha"} onCheckedChange={(c) => setValue(c ? "ha" : "")} />
      <Label htmlFor={id} className="text-[13.5px] font-normal text-slate-600">
        {t(label)}
      </Label>
    </div>
  );
}

export function RadioOption({
  name,
  value,
  label,
}: {
  name: string;
  value: string;
  label: string;
}) {
  const t = useT();
  return (
    <div className="flex items-center gap-2">
      <RadioGroupItem value={value} id={`${name}-${value}`} />
      <Label htmlFor={`${name}-${value}`} className="text-sm font-normal">
        {t(label)}
      </Label>
    </div>
  );
}

/** Section card used inside steps with multiple sub-areas. */
export function SubCard({
  title,
  children,
  className,
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const t = useT();
  return (
    <div className={cn("rounded-lg border border-slate-200 p-5", className)}>
      {title && <h3 className="mb-4 font-semibold text-slate-700">{t(title)}</h3>}
      {children}
    </div>
  );
}
