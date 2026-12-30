import { useCallback, useState } from "react";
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

function parsePrefs(raw: string | null, fallbackCurrency: CurrencyCode): QuickCapturePrefs {
  const fallback: QuickCapturePrefs = {
    lastType: "gasto",
    lastCategoryId: null,
    lastExpenseCategoryId: null,
    lastIncomeCategoryId: null,
    lastCurrency: fallbackCurrency
  };
  if (!raw) return fallback;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return fallback;

    const record = parsed as Record<string, unknown>;
    const lastType: TransactionType =
      record.lastType === "ingreso" || record.lastType === "gasto"
        ? record.lastType
        : "gasto";
    const legacyCategoryId = normalizeId(record.lastCategoryId);
    const lastExpenseCategoryId =
      normalizeId(record.lastExpenseCategoryId) ??
      (lastType === "gasto" ? legacyCategoryId : null);
    const lastIncomeCategoryId =
      normalizeId(record.lastIncomeCategoryId) ??
      (lastType === "ingreso" ? legacyCategoryId : null);
    const lastCategoryId =
      lastType === "ingreso" ? lastIncomeCategoryId : lastExpenseCategoryId;
    const lastCurrency: CurrencyCode =
      record.lastCurrency === "USD" || record.lastCurrency === "COP"
        ? record.lastCurrency
        : fallbackCurrency;

    return {
      lastType,
      lastCategoryId,
      lastExpenseCategoryId,
      lastIncomeCategoryId,
      lastCurrency
    };
  } catch {
    return fallback;
  }
}

export function useQuickCapturePrefs(
  userId: string | undefined,
  defaultCurrency: CurrencyCode
) {
  const storageKey = getStorageKey(userId);

  const [prefs, setPrefs] = useState<QuickCapturePrefs>(() => {
    try {
      return parsePrefs(window.localStorage.getItem(storageKey), defaultCurrency);
    } catch {
      return {
        lastType: "gasto",
        lastCategoryId: null,
        lastExpenseCategoryId: null,
        lastIncomeCategoryId: null,
        lastCurrency: defaultCurrency
      };
    }
  });

  const savePrefs = useCallback(
    (next: QuickCapturePrefs) => {
      const normalized: QuickCapturePrefs = {
        ...next,
        lastExpenseCategoryId:
          next.lastExpenseCategoryId ??
          (next.lastType === "gasto" ? next.lastCategoryId : null),
        lastIncomeCategoryId:
          next.lastIncomeCategoryId ??
          (next.lastType === "ingreso" ? next.lastCategoryId : null),
        lastCategoryId:
          next.lastType === "ingreso"
            ? (next.lastIncomeCategoryId ?? next.lastCategoryId)
            : (next.lastExpenseCategoryId ?? next.lastCategoryId)
      };
      setPrefs(normalized);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(normalized));
      } catch {
        // Ignorar fallos de cuota o modo privado restringido
      }
    },
    [storageKey]
  );

  return { prefs, savePrefs };
}