"use client";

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
import { cn } from "@/lib/utils";
import { useFormField } from "@/lib/form-store";

export function FieldLabel({
  children,
  info = true,
  autoFilled = false,
}: {
  children: React.ReactNode;
  info?: boolean;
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
      {info && <Info className="size-4 shrink-0 text-cargo-blue" />}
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
}: {
  label: string;
  placeholder?: string;
  defaultValue?: string;
  className?: string;
  fieldKey?: string;
  type?: string;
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
      />
    );
  }
  return (
    <div className={className}>
      <FieldLabel>{label}</FieldLabel>
      <Input placeholder={placeholder} defaultValue={defaultValue} type={type} />
    </div>
  );
}

function ConnectedTextField({
  label,
  placeholder,
  className,
  fieldKey,
  type = "text",
}: {
  label: string;
  placeholder?: string;
  className?: string;
  fieldKey: string;
  type?: string;
}) {
  const { value, setValue, meta } = useFormField(fieldKey);
  const autoFilled = !!meta?.auto_filled;

  return (
    <div className={className}>
      <FieldLabel autoFilled={autoFilled}>{label}</FieldLabel>
      <Input
        placeholder={placeholder}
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
            <span className="text-slate-500"> · asl: {meta.original_value}</span>
          )}
        </p>
      )}
    </div>
  );
}

export type Option = { value: string; label: string; flag?: string; emoji?: string };

export function SelectField({
  label,
  options,
  defaultValue,
  placeholder = "Tanlang",
  className,
  fieldKey,
}: {
  label: string;
  options: Option[];
  defaultValue?: string;
  placeholder?: string;
  className?: string;
  fieldKey?: string;
}) {
  if (fieldKey) {
    return (
      <ConnectedSelectField
        label={label}
        options={options}
        placeholder={placeholder}
        className={className}
        fieldKey={fieldKey}
      />
    );
  }
  return (
    <div className={className}>
      <FieldLabel>{label}</FieldLabel>
      <Select defaultValue={defaultValue}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.flag ? `${o.flag} ` : o.emoji ? `${o.emoji} ` : ""}
              {o.label}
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
}: {
  label: string;
  options: Option[];
  placeholder?: string;
  className?: string;
  fieldKey: string;
}) {
  const { value, setValue, meta } = useFormField(fieldKey);
  const autoFilled = !!meta?.auto_filled;

  return (
    <div className={className}>
      <FieldLabel autoFilled={autoFilled}>{label}</FieldLabel>
      <Select value={value || undefined} onValueChange={(v) => setValue(v)}>
        <SelectTrigger
          className={cn(
            "w-full",
            autoFilled && "border-emerald-300 bg-emerald-50/40",
          )}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.flag ? `${o.flag} ` : o.emoji ? `${o.emoji} ` : ""}
              {o.label}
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

export function YesNoRow({
  question,
  name,
  defaultValue,
}: {
  question: string;
  name: string;
  defaultValue?: string;
}) {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 pb-3 last:border-0">
      <span className="text-[13.5px] text-slate-600">{question}</span>
      <div className="flex items-center gap-3">
        <RadioGroup defaultValue={defaultValue} className="flex items-center gap-6">
          <RadioOption name={name} value="ha" label="Ha" />
          <RadioOption name={name} value="yoq" label="Yo‘q" />
        </RadioGroup>
        <Info className="size-4 text-cargo-blue" />
      </div>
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
  return (
    <div className="flex items-center gap-2">
      <RadioGroupItem value={value} id={`${name}-${value}`} />
      <Label htmlFor={`${name}-${value}`} className="text-sm font-normal">
        {label}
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
  return (
    <div className={cn("rounded-lg border border-slate-200 p-5", className)}>
      {title && <h3 className="mb-4 font-semibold text-slate-700">{title}</h3>}
      {children}
    </div>
  );
}
