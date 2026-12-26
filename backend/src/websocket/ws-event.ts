import { DocumentStatus } from '@prisma/client';

/**
 * WebSocket orqali yuboriladigan event (Python `schemas.WSEvent`).
 *
 * Eventlar:
 *   STATUS_UPDATE / PROGRESS — umumiy holat
 *   DOCUMENT_STARTED / DOCUMENT_COMPLETED — bir hujjat boshlandi/tugadi
 *   PAGE_STARTED / PAGE_COMPLETED / PAGE_FAILED — hujjat ichidagi sahifa
 *   MERGING — sahifa natijalari birlashtirilmoqda
 *   COMPLETED — hammasi tugadi (data ichida documents[])
 *   FAILED — umumiy xato
 */
export interface WsEventInput {
  type: string;
  job_id: string;
  status?: DocumentStatus | null;
  progress_percent?: number | null;
  // Hujjat darajasi
  document_index?: number | null; // Joriy hujjat (1-based)
  total_documents?: number | null; // Jami hujjat
  document_type?: string | null; // Joriy hujjat turi
  source_file?: string | null; // Asl fayl nomi
  // Sahifa darajasi
  page_number?: number | null; // Joriy hujjat ichidagi sahifa
  total_pages?: number | null; // Joriy hujjat sahifalari
  message?: string | null;
  data?: Record<string, unknown> | null;
  error?: string | null;
}

export type WsEvent = Required<{ [K in keyof WsEventInput]: WsEventInput[K] }>;

/** Pydantic `model_dump_json()` kabi — barcha maydonlar (yo'qlari null) bir xil tartibda. */
export function buildWsEvent(e: WsEventInput): WsEvent {
  return {
    type: e.type,
    job_id: e.job_id,
    status: e.status ?? null,
    progress_percent: e.progress_percent ?? null,
    document_index: e.document_index ?? null,
    total_documents: e.total_documents ?? null,
    document_type: e.document_type ?? null,
    source_file: e.source_file ?? null,
    page_number: e.page_number ?? null,
    total_pages: e.total_pages ?? null,
    message: e.message ?? null,
    data: e.data ?? null,
    error: e.error ?? null,
  };
}
