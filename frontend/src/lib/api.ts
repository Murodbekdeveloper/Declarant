/**
 * Backend API client.
 * Backend default — http://localhost:8765 (bojxona FastAPI).
 */

const RAW_BASE =
  (typeof process !== "undefined" && process.env?.NEXT_PUBLIC_API_BASE) || "http://localhost:8765";

export const API_BASE = RAW_BASE.replace(/\/$/, "");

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
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Upload xato: ${res.status} ${text}`);
  }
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
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Mapping xato: ${res.status} ${text}`);
  }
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
): Promise<{ token: string }> {
  const res = await fetch(`${API_BASE}/api/telegram/send-confirmation`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ form_fields: formFields, goods }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Telegram yuborilmadi: ${res.status} ${text}`);
  }
  return res.json();
}

export type TelegramStatus = "pending" | "confirmed" | "rejected" | "unknown";

export async function getTelegramStatus(token: string): Promise<TelegramStatus> {
  const res = await fetch(`${API_BASE}/api/telegram/status/${token}`);
  if (!res.ok) throw new Error(`Status xato: ${res.status}`);
  const data = await res.json();
  return data.status as TelegramStatus;
}
