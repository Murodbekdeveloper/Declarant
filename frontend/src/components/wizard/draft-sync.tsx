"use client";

/**
 * Qoralamani server bilan sinxronlash:
 *  - `initialId` berilsa — serverdan yuklaydi;
 *  - har o'zgarishdan ~1 s keyin avtomatik saqlaydi (birinchi saqlashda qoralama yaratiladi va raqam beriladi);
 *  - `ensureDraft()` — fayl biriktirish kabi amallar uchun qoralamani darhol yaratadi.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  createDraft,
  getDeclaration,
  notifyDeclarationsChanged,
  updateDraft,
  type DeclarationStatus,
} from "@/lib/api";
import { isFormEmpty, toPayload, useFormStore } from "@/lib/form-store";

export type SaveState = "idle" | "saving" | "saved" | "error";

type DraftSyncValue = {
  loading: boolean;
  loadError: string | null;
  saveState: SaveState;
  saveError: string | null;
  lastSavedAt: Date | null;
  /** Yuborilgan (tasdiq kutilmoqda / tasdiqlangan) — tahrirlab bo'lmaydi. */
  readOnly: boolean;
  ensureDraft: () => Promise<string>;
  saveNow: () => Promise<void>;
};

const DraftSyncContext = createContext<DraftSyncValue | null>(null);

const AUTOSAVE_MS = 1000;
const EDITABLE: DeclarationStatus[] = ["DRAFT", "REJECTED"];

export function DraftSyncProvider({
  initialId,
  onCreated,
  children,
}: {
  initialId: string | null;
  /** Yangi qoralama yaratilganda (URL'ga id yozish uchun). */
  onCreated: (id: string) => void;
  children: React.ReactNode;
}) {
  const { state, loadDeclaration, setDeclaration } = useFormStore();
  const [loading, setLoading] = useState(!!initialId);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  // Eng so'nggi holat — asinxron saqlash uchun
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const savedRevision = useRef(0);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const creating = useRef<Promise<string> | null>(null);
  const idRef = useRef<string | null>(initialId);

  // 1) Mavjud qoralamani yuklash
  useEffect(() => {
    if (!initialId) return;
    let alive = true;
    getDeclaration(initialId)
      .then((d) => {
        if (!alive) return;
        loadDeclaration(d);
        idRef.current = d.id;
        savedRevision.current = 0;
      })
      .catch((e: Error) => alive && setLoadError(e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [initialId, loadDeclaration]);

  const readOnly = !!state.declaration && !EDITABLE.includes(state.declaration.status);

  /** Qoralamani yaratish (bir vaqtda faqat bitta). */
  const create = useCallback((): Promise<string> => {
    if (idRef.current) return Promise.resolve(idRef.current);
    creating.current ??= (async () => {
      const s = stateRef.current;
      const rev = s.revision;
      const d = await createDraft(toPayload(s));
      idRef.current = d.id;
      savedRevision.current = rev;
      setDeclaration({ id: d.id, number: d.number, status: d.status, updated_at: d.updated_at });
      onCreated(d.id);
      notifyDeclarationsChanged();
      return d.id;
    })().finally(() => {
      creating.current = null;
    });
    return creating.current;
  }, [onCreated, setDeclaration]);

  /** Joriy holatni saqlash (navbat bilan — so'rovlar ustma-ust tushmaydi). */
  const saveNow = useCallback((): Promise<void> => {
    const run = async () => {
      const s = stateRef.current;
      if (s.revision === savedRevision.current && idRef.current) return;
      if (!idRef.current && isFormEmpty(s)) return;
      setSaveState("saving");
      setSaveError(null);
      try {
        if (!idRef.current) {
          await create();
        } else {
          const rev = s.revision;
          const d = await updateDraft(idRef.current, toPayload(s));
          savedRevision.current = rev;
          // Rad etilgan deklaratsiya tahrirlansa — qoralamaga aylanadi
          if (d.status !== stateRef.current.declaration?.status) {
            setDeclaration({ id: d.id, number: d.number, status: d.status, updated_at: d.updated_at });
            notifyDeclarationsChanged();
          }
        }
        setSaveState("saved");
        setLastSavedAt(new Date());
      } catch (e) {
        setSaveState("error");
        setSaveError((e as Error).message);
      }
    };
    const next = chain.current.then(run, run);
    chain.current = next;
    return next;
  }, [create, setDeclaration]);

  const ensureDraft = useCallback(async () => {
    const id = await create();
    return id;
  }, [create]);

  // 2) Avtosaqlash
  useEffect(() => {
    if (loading || readOnly || state.revision === 0 || state.revision === savedRevision.current) return;
    const id = setTimeout(() => void saveNow(), AUTOSAVE_MS);
    return () => clearTimeout(id);
  }, [state.revision, loading, readOnly, saveNow]);

  // 3) Sahifadan chiqishda saqlanmagan o'zgarish bo'lsa — ogohlantirish
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const s = stateRef.current;
      if (s.revision !== savedRevision.current && !isFormEmpty(s)) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  const value = useMemo<DraftSyncValue>(
    () => ({ loading, loadError, saveState, saveError, lastSavedAt, readOnly, ensureDraft, saveNow }),
    [loading, loadError, saveState, saveError, lastSavedAt, readOnly, ensureDraft, saveNow],
  );

  return <DraftSyncContext.Provider value={value}>{children}</DraftSyncContext.Provider>;
}

export function useDraftSync(): DraftSyncValue {
  const ctx = useContext(DraftSyncContext);
  if (!ctx) throw new Error("useDraftSync must be used inside <DraftSyncProvider>");
  return ctx;
}
