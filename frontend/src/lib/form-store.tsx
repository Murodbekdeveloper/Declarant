"use client";

/**
 * Form Store — global state for the declaration wizard.
 *
 * Allows step components to read/write field values by key.
 * AI extraction populates many fields at once via `applyMapping`.
 */

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

export type FieldMeta = {
  source_file?: string;
  original_value?: string;
  confidence?: "high" | "medium" | "low";
  reasoning?: string;
  auto_filled?: boolean; // true if filled by AI
};

export type GoodsRow = {
  hs_code?: string;
  name?: string;
  brand_model?: string;
  country_origin?: string;
  unit?: string;
  quantity?: number | string;
  gross_weight?: number | string;
  net_weight?: number | string;
  invoice_value?: number | string;
  currency?: string;
};

type FormState = {
  fields: Record<string, string | number | null>;
  meta: Record<string, FieldMeta>;
  goods: GoodsRow[];
};

type FormContextValue = {
  state: FormState;
  getField: (key: string) => string;
  setField: (key: string, value: string | number | null) => void;
  getMeta: (key: string) => FieldMeta | undefined;
  applyMapping: (mapping: {
    form_fields?: Record<string, unknown>;
    field_metadata?: Record<string, FieldMeta>;
  }) => void;
  reset: () => void;
};

const FormContext = createContext<FormContextValue | null>(null);

export function FormProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<FormState>({
    fields: {},
    meta: {},
    goods: [],
  });

  const getField = useCallback(
    (key: string): string => {
      const v = state.fields[key];
      if (v === null || v === undefined) return "";
      return String(v);
    },
    [state.fields],
  );

  const setField = useCallback(
    (key: string, value: string | number | null) => {
      setState((prev) => ({
        ...prev,
        fields: { ...prev.fields, [key]: value },
        // Manual edit clears the auto_filled flag
        meta: prev.meta[key]?.auto_filled
          ? { ...prev.meta, [key]: { ...prev.meta[key], auto_filled: false } }
          : prev.meta,
      }));
    },
    [],
  );

  const getMeta = useCallback(
    (key: string) => state.meta[key],
    [state.meta],
  );

  const applyMapping = useCallback(
    (mapping: { form_fields?: Record<string, unknown>; field_metadata?: Record<string, FieldMeta> }) => {
      setState((prev) => {
        const newFields = { ...prev.fields };
        const newMeta = { ...prev.meta };
        let newGoods = prev.goods;

        for (const [k, v] of Object.entries(mapping.form_fields || {})) {
          if (k === "goods") {
            if (Array.isArray(v)) {
              newGoods = v as GoodsRow[];
            }
            continue;
          }
          if (v === null || v === undefined || v === "") continue;
          newFields[k] = v as string | number;
          newMeta[k] = {
            ...(mapping.field_metadata?.[k] || {}),
            auto_filled: true,
          };
        }

        return { fields: newFields, meta: newMeta, goods: newGoods };
      });
    },
    [],
  );

  const reset = useCallback(() => {
    setState({ fields: {}, meta: {}, goods: [] });
  }, []);

  const value = useMemo<FormContextValue>(
    () => ({ state, getField, setField, getMeta, applyMapping, reset }),
    [state, getField, setField, getMeta, applyMapping, reset],
  );

  return <FormContext.Provider value={value}>{children}</FormContext.Provider>;
}

export function useFormStore(): FormContextValue {
  const ctx = useContext(FormContext);
  if (!ctx) throw new Error("useFormStore must be used inside <FormProvider>");
  return ctx;
}

/** Helper hook for a single field — returns [value, setValue, meta]. */
export function useFormField(key: string) {
  const { getField, setField, getMeta } = useFormStore();
  return {
    value: getField(key),
    setValue: (v: string | number | null) => setField(key, v),
    meta: getMeta(key),
  };
}
