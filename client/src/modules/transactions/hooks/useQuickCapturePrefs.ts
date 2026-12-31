import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/api";
import type { TransactionType } from "../types";

export type CurrencyCode = "COP" | "USD";

export interface QuickCapturePrefs {
  lastType: TransactionType;
  lastCategoryId: string | null;
  lastExpenseCategoryId: string | null;
  lastIncomeCategoryId: string | null;
  lastCurrency: CurrencyCode;
}

const STORAGE_PREFIX = "pegasus_quick_capture_v1";

function getStorageKey(userId?: string): string {
  const safeId = userId ? userId.replace(/[^a-zA-Z0-9_-]/g, "") : "default";
  return `${STORAGE_PREFIX}:${safeId || "default"}`;
}

function normalizeId(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function normalizePrefs(
  next: Partial<QuickCapturePrefs>,
  fallbackCurrency: CurrencyCode
): QuickCapturePrefs {
  const lastType: TransactionType =
    next.lastType === "ingreso" || next.lastType === "gasto" ? next.lastType : "gasto";
  const legacyCategoryId = normalizeId(next.lastCategoryId);
  const lastExpenseCategoryId =
    normalizeId(next.lastExpenseCategoryId) ??
    (lastType === "gasto" ? legacyCategoryId : null);
  const lastIncomeCategoryId =
    normalizeId(next.lastIncomeCategoryId) ??
    (lastType === "ingreso" ? legacyCategoryId : null);
  const lastCategoryId =
    lastType === "ingreso" ? lastIncomeCategoryId : lastExpenseCategoryId;
  const lastCurrency: CurrencyCode =
    next.lastCurrency === "USD" || next.lastCurrency === "COP"
      ? next.lastCurrency
      : fallbackCurrency;

  return {
    lastType,
    lastCategoryId,
    lastExpenseCategoryId,
    lastIncomeCategoryId,
    lastCurrency
  };
}

function parsePrefs(raw: string | null, fallbackCurrency: CurrencyCode): QuickCapturePrefs {
  const fallback = normalizePrefs({}, fallbackCurrency);
  if (!raw) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return fallback;
    return normalizePrefs(parsed as Partial<QuickCapturePrefs>, fallbackCurrency);
  } catch {
    return fallback;
  }
}

export function useQuickCapturePrefs(
  userId: string | undefined,
  defaultCurrency: CurrencyCode
) {
  const storageKey = getStorageKey(userId);
  const [serverPrefsSupported, setServerPrefsSupported] = useState(true);

  const [prefs, setPrefs] = useState<QuickCapturePrefs>(() => {
    try {
      return parsePrefs(window.localStorage.getItem(storageKey), defaultCurrency);
    } catch {
      return normalizePrefs({}, defaultCurrency);
    }
  });

  useEffect(() => {
    if (!userId || !serverPrefsSupported) return;
    let active = true;
    void (async () => {
      const res = await apiRequest<QuickCapturePrefs>("/api/recurring/prefs");
      if (!active) return;
      if (res.status === 404) {
        setServerPrefsSupported(false);
        return;
      }
      if (!res.ok || !res.data) return;
      const synced = normalizePrefs(res.data, defaultCurrency);
      setPrefs(synced);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(synced));
      } catch {
        // Ignorar fallos de cuota
      }
    })();
    return () => {
      active = false;
    };
  }, [userId, defaultCurrency, storageKey, serverPrefsSupported]);

  const savePrefs = useCallback(
    (next: QuickCapturePrefs) => {
      const normalized = normalizePrefs(next, defaultCurrency);
      setPrefs(normalized);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(normalized));
      } catch {
        // Ignorar fallos de cuota
      }
      if (userId && serverPrefsSupported) {
        void apiRequest<QuickCapturePrefs>("/api/recurring/prefs", {
          method: "PUT",
          body: JSON.stringify(normalized)
        }).then((res) => {
          if (res.status === 404) setServerPrefsSupported(false);
        });
      }
    },
    [storageKey, defaultCurrency, userId, serverPrefsSupported]
  );

  return { prefs, savePrefs };
}