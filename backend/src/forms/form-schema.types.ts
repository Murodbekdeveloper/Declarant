export interface FormOption {
  value: string;
  label: string;
  synonyms?: string[];
}

export interface FormField {
  key: string;
  label?: string;
  /** text | number | date | select | textarea | radio | yesno */
  type?: string;
  required?: boolean;
  default?: string;
  options?: FormOption[];
  /** AI ga qaerdan olishni aytadi (CMR, INVOICE, PASSPORT, ...) */
  source_hints?: string[];
}

export interface FormTab {
  id: string;
  label?: string;
  is_list?: boolean;
  list_source?: string;
  fields: FormField[];
}

export interface FormStep {
  id: number;
  label?: string;
  fields?: FormField[];
  tabs?: FormTab[];
}

export interface FormSchema {
  name: string;
  label?: string;
  steps: FormStep[];
}

export interface FlatFormField extends FormField {
  step_id: number;
  tab_id: string | null;
  is_list_field?: boolean;
  list_source?: string;
}
