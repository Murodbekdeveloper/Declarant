/**
 * Backend API client.
 * Backend default — http://localhost:8765 (backend/, NestJS).
 */

const RAW_BASE =
  (typeof process !== "undefined" && process.env?.NEXT_PUBLIC_API_BASE) || "http://localhost:8765";

export const API_BASE = RAW_BASE.replace(/\/$/, "");

/** Backend xatosi: `{detail}` matni ajratib olinadi (foydalanuvchiga tushunarli bo'lishi uchun). */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function readError(res: Response): Promise<ApiError> {
  const text = await res.text().catch(() => "");
  let detail = text;
  try {
    const j = JSON.parse(text);
    const d = j?.detail ?? j?.message;
    detail = Array.isArray(d) ? d.join("; ") : typeof d === "string" ? d : text;
  } catch {
    /* matn JSON emas */
  }
  return new ApiError(detail || `HTTP ${res.status}`, res.status);
}

export type UploadResponse = {
  job_id: string;
  document_id: string;
  websocket_url: string;
  status: string;
  total_pages: number;
};

export type WsEvent = {
  type: string;
  job_id: string;
  status?: string;
  progress_percent?: number;
  document_index?: number;
  total_documents?: number;
  document_type?: string;
  source_file?: string;
  page_number?: number;
  total_pages?: number;
  message?: string;
  data?: Record<string, unknown>;
  error?: string;
};

export type MappingResponse = {
  job_id: string;
  form_name: string;
  mapping: {
    form_fields: Record<string, unknown>;
    field_metadata: Record<string, {
      source_file?: string;
      original_value?: string;
      confidence?: "high" | "medium" | "low";
      reasoning?: string;
    }>;
    stats: {
      filled_count: number;
      total_count: number;
      fill_percent: number;
      mapping_ms: number;
      mapping_tokens: number;
    };
  };
};

export async function uploadFiles(files: File[]): Promise<UploadResponse> {
  const fd = new FormData();
  files.forEach((f) => fd.append("files", f));
  const res = await fetch(`${API_BASE}/api/upload`, { method: "POST", body: fd });
  if (!res.ok) throw await readError(res);
  return res.json();
}

export async function mapJobToForm(
  jobId: string,
  formName = "declaration_create",
): Promise<MappingResponse> {
  const res = await fetch(
    `${API_BASE}/api/forms/map-existing/${jobId}?form=${formName}`,
    { method: "POST" },
  );
  if (!res.ok) throw await readError(res);
  return res.json();
}

export function makeWsUrl(jobId: string): string {
  const base = API_BASE.replace(/^http/, "ws");
  return `${base}/ws/process/${jobId}`;
}

// ===== Telegram tasdiqlash =====

export async function sendTelegramConfirmation(
  formFields: Record<string, unknown>,
  goods: unknown[],
  declarationId?: string | null,
): Promise<{ token: string; declaration_id: string; declaration_number: string }> {
  const res = await fetch(`${API_BASE}/api/telegram/send-confirmation`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ form_fields: formFields, goods, declaration_id: declarationId ?? undefined }),
  });
  if (!res.ok) throw await readError(res);
  return res.json();
}

export type TelegramInfo = { configured: boolean; approver: string };
export const getTelegramInfo = () => getJson<TelegramInfo>("/api/telegram/info");

export type TelegramStatus = "pending" | "confirmed" | "rejected" | "unknown";

export async function getTelegramStatus(token: string): Promise<TelegramStatus> {
  const res = await fetch(`${API_BASE}/api/telegram/status/${token}`);
  if (!res.ok) throw new Error(`Status xato: ${res.status}`);
  const data = await res.json();
  return data.status as TelegramStatus;
}

// ===== Umumiy GET/DELETE yordamchilari =====

async function getJson<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params ?? {})) {
    if (v !== undefined && v !== "") qs.set(k, String(v));
  }
  const url = `${API_BASE}${path}${qs.toString() ? `?${qs}` : ""}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw await readError(res);
  return res.json();
}

async function deleteReq(path: string): Promise<void> {
  const res = await fetch(`${API_BASE}${path}`, { method: "DELETE" });
  if (!res.ok && res.status !== 204) throw await readError(res);
}

async function sendJson<T>(method: "POST" | "PUT", path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw await readError(res);
  return res.json();
}

export type Paged<T> = { items: T[]; total: number };

// ===== Yuborilgan deklaratsiyalar =====

export type DeclarationCategory = "avto" | "temir-yol" | "energiya" | "e-kommersiya";
export type DeclarationStatus = "DRAFT" | "PENDING_CONFIRMATION" | "CONFIRMED" | "REJECTED";

export type Declaration = {
  id: string;
  number: string;
  category: DeclarationCategory;
  transport_type: string | null;
  form_fields: Record<string, unknown>;
  goods: Record<string, unknown>[];
  status: DeclarationStatus;
  sender: string | null;
  receiver: string | null;
  carrier_name: string | null;
  vehicle_plate: string | null;
  invoice_number: string | null;
  created_at: string;
  updated_at: string;
  decided_at: string | null;
  telegram_token?: string | null;
  attachments?: Attachment[];
};

export type Attachment = {
  id: string;
  original_name: string;
  size_bytes: number;
  mime_type: string | null;
  created_at: string;
};

export type DraftPayload = { form_fields: Record<string, unknown>; goods: unknown[] };

export const listDeclarations = (p: {
  category?: DeclarationCategory;
  status?: DeclarationStatus;
  search?: string;
  skip?: number;
  limit?: number;
}) => getJson<Paged<Declaration>>("/api/declarations", p);

export type DeclarationStats = Record<DeclarationCategory, Record<DeclarationStatus | "total", number>> & {
  drafts: number;
};
export const declarationStats = () => getJson<DeclarationStats>("/api/declarations/stats");

export const getDeclaration = (id: string) => getJson<Declaration>(`/api/declarations/${id}`);
export const createDraft = (p: DraftPayload) => sendJson<Declaration>("POST", "/api/declarations", p);
export const updateDraft = (id: string, p: DraftPayload) => sendJson<Declaration>("PUT", `/api/declarations/${id}`, p);

// ===== Qo'shimcha hujjat fayllari =====

export async function uploadAttachment(file: File, declarationId: string): Promise<Attachment> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`${API_BASE}/api/attachments?declaration_id=${encodeURIComponent(declarationId)}`, {
    method: "POST",
    body: fd,
  });
  if (!res.ok) throw await readError(res);
  return res.json();
}
export const attachmentUrl = (id: string) => `${API_BASE}/api/attachments/${id}/download`;
export const deleteAttachment = (id: string) => deleteReq(`/api/attachments/${id}`);

/** Deklaratsiyalar o'zgarganda (saqlash, yuborish, o'chirish) — hisoblagichlar yangilanishi uchun. */
export const DECLARATIONS_CHANGED = "declarations:changed";
export function notifyDeclarationsChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(DECLARATIONS_CHANGED));
}

export async function deleteDeclaration(id: string): Promise<void> {
  await deleteReq(`/api/declarations/${id}`);
  notifyDeclarationsChanged();
}

// ===== E-Arxiv (yuklangan hujjatlar) =====

export type DocumentListItem = {
  id: string;
  job_id: string;
  document_type: string;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  total_pages: number;
  pages_processed: number;
  original_filenames: string[];
  created_at: string;
};

export type DocumentDetail = DocumentListItem & {
  file_paths: string[];
  mime_types: string[];
  total_size_bytes: number;
  extracted_data: {
    documents?: {
      document_index: number;
      source_file: string;
      document_type: string;
      page_count: number;
      status: string;
      error?: string;
      extracted_data: Record<string, unknown> | null;
    }[];
    summary?: Record<string, number>;
  } | null;
  error_message: string | null;
  ai_model_used: string | null;
  processing_ms: number | null;
  tokens_used: number | null;
  processed_at: string | null;
};

export const listDocuments = (p: { skip?: number; limit?: number; status?: string }) =>
  getJson<DocumentListItem[]>("/api/documents", p);
export const getDocument = (id: string) => getJson<DocumentDetail>(`/api/documents/${id}`);
export const deleteDocument = (id: string) => deleteReq(`/api/documents/${id}`);

// ===== Deklaratsiyalardan olinadigan ro'yxatlar =====

export type Participant = {
  name: string;
  role: "sender" | "receiver" | "carrier" | "broker";
  tax_id: string | null;
  country: string | null;
  person_type: string | null;
  phone: string | null;
  declarations_count: number;
  last_declaration_at: string;
  last_declaration_number: string;
};

export type CargoOperation = {
  declaration_id: string;
  declaration_number: string;
  category: DeclarationCategory;
  status: DeclarationStatus;
  created_at: string;
  smr_number: string | null;
  smr_date: string | null;
  start_country: string | null;
  end_country: string | null;
  vehicle_plate: string | null;
  trailer_plate: string | null;
  packages_count: number | null;
  weight_kg: number | null;
  goods_count: number;
  sender: string | null;
  receiver: string | null;
};

export type Contract = {
  declaration_id: string;
  declaration_number: string;
  status: DeclarationStatus;
  created_at: string;
  invoice_number: string | null;
  invoice_date: string | null;
  delivery_terms: string | null;
  delivery_place: string | null;
  seller: string | null;
  buyer: string | null;
  seller_country: string | null;
  buyer_country: string | null;
  goods_count: number;
  total_value: number | null;
  currency: string | null;
};

export const listParticipants = (search?: string) => getJson<Paged<Participant>>("/api/participants", { search });
export const listCargoOperations = (search?: string) =>
  getJson<Paged<CargoOperation>>("/api/cargo-operations", { search });
export const listContracts = (search?: string) => getJson<Paged<Contract>>("/api/contracts", { search });

// ===== Valyuta kurslari (cbu.uz, backend orqali) =====

export type FxRate = { code: string; numeric: string; rate: number; diff: number; nominal: number };
export type FxResponse = { date: string | null; source: string; stale: boolean; rates: FxRate[] };
export const getFxRates = () => getJson<FxResponse>("/api/fx-rates");
