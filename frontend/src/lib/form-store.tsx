"use client";

/**
 * Form Store — deklaratsiya wizard'ining global holati.
 *
 *  - `fields`  — flat kalitli maydonlar ("carrier.name", "cargo_docs.smr_number", ...)
 *  - `goods`   — tovarlar ro'yxati (qo'lda qo'shiladi yoki AI to'ldiradi)
 *  - `docs`    — qo'shimcha hujjatlar (turi, raqami, sanasi, biriktirilgan fayl)
 *  - `declaration` — serverdagi qoralama (id, raqam, holat). Avtosaqlash shu id bilan ishlaydi.
 *
 * `revision` har bir foydalanuvchi o'zgarishida oshadi — avtosaqlash shuni kuzatadi.
 */

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { Declaration, DeclarationStatus } from "@/lib/api";

export type FieldMeta = {
  source_file?: string;
  original_value?: string;
  confidence?: "high" | "medium" | "low";
  reasoning?: string;
  auto_filled?: boolean; // true — AI to'ldirgan
};

export type GoodsRow = {
  hs_code?: string;
  name?: string;
  brand_model?: string;
  category?: string;
  group?: string;
  pack_type?: string;
  country_origin?: string;
  unit?: string;
  quantity?: number | string;
  gross_weight?: number | string;
  net_weight?: number | string;
  invoice_value?: number | string;
  currency?: string;
  ai?: boolean; // AI to'ldirgan qator
};

export type AdditionalDoc = {
  id: string; // mahalliy id
  type: string; // DOC_TYPES qiymati
  type_label?: string;
  number?: string;
  date?: string;
  attachment_id?: string;
  file_name?: string;
  file_size?: number;
};

export type DeclarationRef = {
  id: string;
  number: string;
  status: DeclarationStatus;
  updated_at?: string;
  telegram_token?: string | null;
};

type FieldValue = string | number | null;

type FormState = {
  fields: Record<string, FieldValue>;
  meta: Record<string, FieldMeta>;
  goods: GoodsRow[];
  docs: AdditionalDoc[];
  declaration: DeclarationRef | null;
  revision: number; // foydalanuvchi o'zgarishlari soni (avtosaqlash uchun)
};

type FormContextValue = {
  state: FormState;
  getField: (key: string) => string;
  setField: (key: string, value: FieldValue) => void;
  getMeta: (key: string) => FieldMeta | undefined;
  applyMapping: (mapping: {
    form_fields?: Record<string, unknown>;
    field_metadata?: Record<string, FieldMeta>;
  }) => void;
  addGood: (row: GoodsRow) => void;
  updateGood: (index: number, row: GoodsRow) => void;
  removeGood: (index: number) => void;
  addDoc: (doc: AdditionalDoc) => void;
  removeDoc: (id: string) => void;
  setDeclaration: (d: DeclarationRef | null) => void;
  loadDeclaration: (d: Declaration) => void;
  reset: () => void;
  filledCount: number;
};

const FormContext = createContext<FormContextValue | null>(null);

const EMPTY: FormState = { fields: {}, meta: {}, goods: [], docs: [], declaration: null, revision: 0 };

const isFilled = (v: unknown) => v !== null && v !== undefined && String(v).trim() !== "";

/** Serverga yuboriladigan ko'rinish: hujjatlar `additional_docs` kaliti ostida. */
export function toPayload(state: Pick<FormState, "fields" | "goods" | "docs">) {
  const goods = state.goods.map((g) => {
    const clean = { ...g };
    delete clean.ai;
    return clean;
  });
  return {
    form_fields: { ...state.fields, ...(state.docs.length ? { additional_docs: state.docs } : {}) },
    goods,
  };
}

/** Forma bo'shmi (saqlash/yuborishga arzimaydi). */
export function isFormEmpty(state: Pick<FormState, "fields" | "goods" | "docs">) {
  return !Object.values(state.fields).some(isFilled) && state.goods.length === 0 && state.docs.length === 0;
}

export function FormProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<FormState>(EMPTY);

  const getField = useCallback(
    (key: string): string => {
      const v = state.fields[key];
      if (v === null || v === undefined) return "";
      return String(v);
    },
    [state.fields],
  );

  const setField = useCallback((key: string, value: FieldValue) => {
    setState((prev) => {
      if (prev.fields[key] === value) return prev;
      return {
        ...prev,
        fields: { ...prev.fields, [key]: value },
        // Qo'lda tahrirlash AI belgisini olib tashlaydi
        meta: prev.meta[key]?.auto_filled
          ? { ...prev.meta, [key]: { ...prev.meta[key], auto_filled: false } }
          : prev.meta,
        revision: prev.revision + 1,
      };
    });
  }, []);

  const getMeta = useCallback((key: string) => state.meta[key], [state.meta]);

  const applyMapping = useCallback(
    (mapping: { form_fields?: Record<string, unknown>; field_metadata?: Record<string, FieldMeta> }) => {
      setState((prev) => {
        const newFields = { ...prev.fields };
        const newMeta = { ...prev.meta };
        let newGoods = prev.goods;

        for (const [k, v] of Object.entries(mapping.form_fields || {})) {
          if (k === "goods") {
            if (Array.isArray(v) && v.length) {
              newGoods = (v as GoodsRow[]).map((g) => ({ ...g, ai: true }));
            }
            continue;
          }
          if (v === null || v === undefined || v === "") continue;
          newFields[k] = v as string | number;
          newMeta[k] = { ...(mapping.field_metadata?.[k] || {}), auto_filled: true };
        }

        return { ...prev, fields: newFields, meta: newMeta, goods: newGoods, revision: prev.revision + 1 };
      });
    },
    [],
  );

  const addGood = useCallback((row: GoodsRow) => {
    setState((prev) => ({ ...prev, goods: [...prev.goods, row], revision: prev.revision + 1 }));
  }, []);

  const updateGood = useCallback((index: number, row: GoodsRow) => {
    setState((prev) => ({
      ...prev,
      goods: prev.goods.map((g, i) => (i === index ? row : g)),
      revision: prev.revision + 1,
    }));
  }, []);

  const removeGood = useCallback((index: number) => {
    setState((prev) => ({ ...prev, goods: prev.goods.filter((_, i) => i !== index), revision: prev.revision + 1 }));
  }, []);

  const addDoc = useCallback((doc: AdditionalDoc) => {
    setState((prev) => ({ ...prev, docs: [...prev.docs, doc], revision: prev.revision + 1 }));
  }, []);

  const removeDoc = useCallback((id: string) => {
    setState((prev) => ({ ...prev, docs: prev.docs.filter((d) => d.id !== id), revision: prev.revision + 1 }));
  }, []);

  /** Server javobidan keyin (revision oshmaydi — bu foydalanuvchi o'zgarishi emas). */
  const setDeclaration = useCallback((d: DeclarationRef | null) => {
    setState((prev) => ({ ...prev, declaration: d }));
  }, []);

  /** Serverdagi qoralamani formaga yuklash. */
  const loadDeclaration = useCallback((d: Declaration) => {
    const { additional_docs, ...rest } = (d.form_fields ?? {}) as Record<string, unknown>;
    const fields: Record<string, FieldValue> = {};
    for (const [k, v] of Object.entries(rest)) {
      if (v === null || typeof v === "string" || typeof v === "number") fields[k] = v;
      else if (typeof v === "boolean") fields[k] = v ? "ha" : "yoq";
    }
    setState({
      fields,
      meta: {},
      goods: Array.isArray(d.goods) ? (d.goods as GoodsRow[]) : [],
      docs: Array.isArray(additional_docs) ? (additional_docs as AdditionalDoc[]) : [],
      declaration: {
        id: d.id,
        number: d.number,
        status: d.status,
        updated_at: d.updated_at,
        telegram_token: d.telegram_token,
      },
      revision: 0,
    });
  }, []);

  const reset = useCallback(() => setState(EMPTY), []);

  const filledCount = useMemo(
    () => Object.values(state.fields).filter(isFilled).length + state.goods.length + state.docs.length,
    [state.fields, state.goods, state.docs],
  );

  const value = useMemo<FormContextValue>(
    () => ({
      state,
      getField,
      setField,
      getMeta,
      applyMapping,
      addGood,
      updateGood,
      removeGood,
      addDoc,
      removeDoc,
      setDeclaration,
      loadDeclaration,
      reset,
      filledCount,
    }),
    [
      state,
      getField,
      setField,
      getMeta,
      applyMapping,
      addGood,
      updateGood,
      removeGood,
      addDoc,
      removeDoc,
      setDeclaration,
      loadDeclaration,
      reset,
      filledCount,
    ],
  );

  return <FormContext.Provider value={value}>{children}</FormContext.Provider>;
}

export function useFormStore(): FormContextValue {
  const ctx = useContext(FormContext);
  if (!ctx) throw new Error("useFormStore must be used inside <FormProvider>");
  return ctx;
}

/** Bitta maydon uchun yordamchi hook — { value, setValue, meta }. */
export function useFormField(key: string) {
  const { getField, setField, getMeta } = useFormStore();
  return {
    value: getField(key),
    setValue: (v: FieldValue) => setField(key, v),
    meta: getMeta(key),
  };
}
