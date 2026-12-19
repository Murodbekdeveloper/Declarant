/**
 * Frontend bojxona deklaratsiyasi formasiga AI ma'lumotlarini avtomatik to'ldirish uchun
 * form schema'lar registri (Python `form_schemas.py`).
 *
 * Har bir field uchun:
 *   - key: backend tomonidan ishlatiladigan kalit (frontend formasidagi name)
 *   - label: o'zbekcha label (foydalanuvchi ko'radi)
 *   - type: text|number|date|select|textarea|radio|yesno
 *   - options: select uchun — value+label+synonyms (multi-lingual moslashtirish uchun)
 *   - source_hints: AI ga aytamiz qaerdan olishni (CMR, INVOICE, PASSPORT, ...)
 *
 * Ma'lumotlarning o'zi `form-schemas.data.ts` da.
 */
import { DECLARATION_FORM_SCHEMA } from './form-schemas.data';
import { FlatFormField, FormSchema } from './form-schema.types';

export * from './form-schemas.data';

export const FORM_SCHEMAS: Record<string, FormSchema> = {
  declaration_create: DECLARATION_FORM_SCHEMA,
};

export class FormSchemaNotFoundError extends Error {}

export function getFormSchema(name: string): FormSchema {
  const schema = Object.prototype.hasOwnProperty.call(FORM_SCHEMAS, name) ? FORM_SCHEMAS[name] : undefined;
  if (!schema) {
    throw new FormSchemaNotFoundError(
      `Form schema yo'q: ${name}. Mavjud: [${Object.keys(FORM_SCHEMAS).map((k) => `'${k}'`).join(', ')}]`,
    );
  }
  return schema;
}

export function getAllFormNames(): string[] {
  return Object.keys(FORM_SCHEMAS);
}

/**
 * Forma'ning hamma field'larini flat ro'yxatga aylantirish (mapping uchun qulay).
 * Har field'da `step_id` va `tab_id` qo'shiladi.
 */
export function getFlatFieldList(schema: FormSchema): FlatFormField[] {
  const flat: FlatFormField[] = [];
  for (const step of schema.steps ?? []) {
    for (const f of step.fields ?? []) flat.push({ ...f, step_id: step.id, tab_id: null });
    for (const tab of step.tabs ?? []) {
      for (const f of tab.fields) {
        if (tab.is_list) {
          // List'lar alohida — har itemga aylantiriladi
          flat.push({ ...f, step_id: step.id, tab_id: tab.id, is_list_field: true, list_source: tab.list_source });
        } else {
          flat.push({ ...f, step_id: step.id, tab_id: tab.id });
        }
      }
    }
  }
  return flat;
}
