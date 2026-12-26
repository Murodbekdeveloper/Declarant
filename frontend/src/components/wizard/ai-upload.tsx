"use client";

import { useT } from "@/i18n/i18n-provider";
import { useCallback, useEffect, useRef, useState } from "react";
import { Upload, FileText, X, Loader2, Sparkles, CheckCircle2, AlertCircle } from "lucide-react";
import { useFormStore } from "@/lib/form-store";
import { makeWsUrl, mapJobToForm, uploadFiles, type WsEvent } from "@/lib/api";
import { cn } from "@/lib/utils";

type Status =
  | { kind: "idle" }
  | { kind: "uploading" }
  | { kind: "processing"; progress: number; message: string }
  | { kind: "mapping"; startedAt: number }
  | { kind: "done"; filled: number; total: number; ms: number }
  | { kind: "error"; message: string };

export function AiUpload() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [dragOver, setDragOver] = useState(false);
  const [lastJobId, setLastJobId] = useState<string | null>(null);
  const [mappingTimer, setMappingTimer] = useState(0);
  const { applyMapping, reset } = useFormStore();
  const t = useT();

  // Mapping uchun progress timer
  useEffect(() => {
    if (status.kind !== "mapping") return;
    const id = window.setInterval(() => {
      setMappingTimer(Math.floor((Date.now() - status.startedAt) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [status]);

  const addFiles = useCallback((incoming: FileList | File[]) => {
    const arr = Array.from(incoming).filter((f) => {
      const ok = f.type.startsWith("image/") || f.type === "application/pdf";
      return ok;
    });
    setFiles((prev) => [...prev, ...arr].slice(0, 20));
  }, []);

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files) addFiles(e.dataTransfer.files);
  };

  const runMapping = useCallback(
    async (jobId: string) => {
      setStatus({ kind: "mapping", startedAt: Date.now() });
      try {
        const mapped = await mapJobToForm(jobId);
        applyMapping(mapped.mapping);
        setStatus({
          kind: "done",
          filled: mapped.mapping.stats.filled_count,
          total: mapped.mapping.stats.total_count,
          ms: mapped.mapping.stats.mapping_ms,
        });
      } catch (err) {
        setStatus({ kind: "error", message: (err as Error).message });
      }
    },
    [applyMapping],
  );

  const handleProcess = useCallback(async () => {
    if (!files.length) return;
    reset();
    setStatus({ kind: "uploading" });

    try {
      const upload = await uploadFiles(files);
      setLastJobId(upload.job_id);
      const ws = new WebSocket(makeWsUrl(upload.job_id));

      ws.onmessage = (ev) => {
        const event: WsEvent = JSON.parse(ev.data);
        if (event.progress_percent !== undefined && event.type !== "COMPLETED") {
          setStatus({
            kind: "processing",
            progress: event.progress_percent ?? 0,
            message: event.message ?? "",
          });
        }
        if (event.type === "COMPLETED") {
          ws.close();
          void runMapping(upload.job_id);
        }
        if (event.type === "FAILED") {
          setStatus({ kind: "error", message: event.error ?? t("Tahlil xato") });
          ws.close();
        }
      };
      ws.onerror = () => {
        setStatus({ kind: "error", message: t("WebSocket xato") });
      };
    } catch (err) {
      setStatus({ kind: "error", message: (err as Error).message });
    }
  }, [files, reset, runMapping, t]);

  const busy = ["uploading", "processing", "mapping"].includes(status.kind);

  return (
    <div className="rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 p-5 shadow-sm md:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="size-5 text-cargo-blue" />
            <h2 className="text-base font-semibold text-slate-800">
              {t("AI orqali avtomatik to'ldirish")}
            </h2>
          </div>
          <p className="mt-1 text-[13px] text-slate-600">
            {t("CMR, Invoice, Packing List, Pasport, Tex passport — hujjatlarni tashlang, AI o'qib forma maydonlarini avtomatik to'ldiradi.")}
          </p>
        </div>
      </div>

      {/* Drop zone */}
      <div
        onClick={() => !busy && fileInputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={cn(
          "cursor-pointer rounded-lg border-2 border-dashed bg-white/60 px-5 py-6 text-center transition",
          dragOver
            ? "border-cargo-blue bg-white"
            : "border-slate-300 hover:border-cargo-blue/60",
          busy && "cursor-not-allowed opacity-60",
        )}
      >
        <Upload className="mx-auto mb-2 size-7 text-cargo-blue" />
        <p className="text-[13.5px] font-medium text-slate-700">
          {t("Hujjatlarni tashlang yoki bosing")}
        </p>
        <p className="text-[12px] text-slate-500">
          {t("PDF / JPG / PNG — bir nechta fayl (max 20)")}
        </p>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,application/pdf"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {/* Selected files */}
      {files.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {files.map((f, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[12.5px] text-slate-700 shadow-sm ring-1 ring-slate-200"
            >
              <FileText className="size-3.5 text-cargo-blue" />
              {f.name.length > 36 ? f.name.slice(0, 34) + "…" : f.name}
              {!busy && (
                <button
                  type="button"
                  onClick={() => removeFile(i)}
                  className="text-slate-400 hover:text-rose-500"
                  aria-label={t("O'chirish")}
                >
                  <X className="size-3.5" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {/* Action */}
      {files.length > 0 && status.kind === "idle" && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            onClick={handleProcess}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-md bg-cargo-blue px-4 py-2 text-[13.5px] font-semibold text-white shadow-sm transition hover:bg-cargo-blue-600 disabled:opacity-60"
          >
            <Sparkles className="size-4" />
            {t("AI bilan tahlil qilish")}
          </button>
          <button
            onClick={() => setFiles([])}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-[13.5px] font-medium text-slate-700 hover:bg-slate-50"
          >
            {t("Tozalash")}
          </button>
        </div>
      )}

      {/* Status display */}
      {status.kind !== "idle" && (
        <div className="mt-4 rounded-lg bg-white/80 p-4 ring-1 ring-slate-200">
          {status.kind === "uploading" && (
            <div className="flex items-center gap-2 text-[13.5px] text-slate-700">
              <Loader2 className="size-4 animate-spin text-cargo-blue" />
              {t("Fayllar yuklanmoqda...")}
            </div>
          )}
          {status.kind === "processing" && (
            <>
              <div className="mb-2 flex items-center justify-between text-[13px]">
                <span className="flex items-center gap-2 text-slate-700">
                  <Loader2 className="size-4 animate-spin text-cargo-blue" />
                  {status.message || t("AI tahlil qilmoqda...")}
                </span>
                <span className="font-semibold text-cargo-blue">{status.progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-gradient-to-r from-cargo-blue to-indigo-500 transition-all"
                  style={{ width: `${status.progress}%` }}
                />
              </div>
            </>
          )}
          {status.kind === "mapping" && (
            <div className="flex flex-wrap items-center gap-2 text-[13.5px] text-slate-700">
              <Loader2 className="size-4 animate-spin text-cargo-blue" />
              <span>{t("AI forma maydonlariga moslashtirilmoqda... (~60-90 sek)")}</span>
              <span className="ml-1 rounded-full bg-blue-100 px-2 py-0.5 text-[12px] font-semibold text-blue-700">
                {mappingTimer}s
              </span>
            </div>
          )}
          {status.kind === "done" && (
            <div className="flex flex-wrap items-center gap-3 text-[13.5px]">
              <span className="inline-flex items-center gap-2 font-semibold text-emerald-600">
                <CheckCircle2 className="size-5" />
                {t("Forma to'ldirildi")}
              </span>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-[12.5px] font-medium text-emerald-700">
                {status.filled}/{status.total} {t("maydon")} ({Math.round((status.filled / Math.max(1, status.total)) * 100)}%)
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-[12.5px] text-slate-600">
                {Math.round(status.ms / 1000)}s
              </span>
              {lastJobId && (
                <button
                  onClick={() => void runMapping(lastJobId)}
                  className="rounded-md border border-cargo-blue/40 px-3 py-1 text-[12.5px] font-medium text-cargo-blue hover:bg-cargo-blue/5"
                >
                  🔁 {t("Qayta mapping")}
                </button>
              )}
              <button
                onClick={() => {
                  setFiles([]);
                  setStatus({ kind: "idle" });
                }}
                className="ml-auto text-[12.5px] font-medium text-cargo-blue hover:underline"
              >
                {t("Yana hujjat yuklash")}
              </button>
            </div>
          )}
          {status.kind === "error" && (
            <div className="flex items-start gap-2 text-[13.5px] text-rose-600">
              <AlertCircle className="size-4 shrink-0" />
              <div className="flex-1">
                <p className="font-semibold">{t("Xato")}</p>
                <p className="text-[12.5px] text-rose-500">{status.message}</p>
              </div>
              {lastJobId && (
                <button
                  onClick={() => void runMapping(lastJobId)}
                  className="text-[12.5px] font-medium text-cargo-blue hover:underline"
                >
                  {t("Mapping qayta")}
                </button>
              )}
              <button
                onClick={() => setStatus({ kind: "idle" })}
                className="text-[12.5px] text-cargo-blue hover:underline"
              >
                {t("Reset")}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
