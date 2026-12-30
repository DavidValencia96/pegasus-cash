import { useCallback, useState } from "react";
import type { CurrencyCode, TransactionType } from "../types";

export interface CustomAutocompleteRule {
  id: string;
  keyword: string;
  label: string;
  type: TransactionType;
  currency: CurrencyCode;
  categoryId: string | null;
}

const STORAGE_PREFIX = "pegasus:autocomplete-rules:";
const MAX_RULES = 25;

export function normalizeAutocompleteText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function getStorageKey(userId?: string | null): string {
  return `${STORAGE_PREFIX}${userId ?? "anon"}`;
}

function readRules(storageKey: string): CustomAutocompleteRule[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CustomAutocompleteRule =>
          Boolean(item) &&
          typeof item.id === "string" &&
          typeof item.keyword === "string" &&
          typeof item.label === "string" &&
          (item.type === "gasto" || item.type === "ingreso") &&
          (item.currency === "COP" || item.currency === "USD")
      )
      .slice(0, MAX_RULES);
  } catch {
    return [];
  }
}

export function useCustomAutocompleteRules(userId?: string | null) {
  const storageKey = getStorageKey(userId);
  const [state, setState] = useState<{
    storageKey: string;
    rules: CustomAutocompleteRule[];
  }>(() => ({
    storageKey,
    rules: readRules(storageKey)
  }));

  const rules = state.storageKey === storageKey ? state.rules : readRules(storageKey);

  const persist = useCallback(
    (next: CustomAutocompleteRule[]) => {
      const clamped = next.slice(0, MAX_RULES);
      setState({ storageKey, rules: clamped });
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(clamped));
        } catch {
          // Ignorar errores de cuota/privacidad en localStorage
        }
      }
    },
    [storageKey]
  );

  const addRule = useCallback(
    (input: {
      keyword: string;
      label?: string;
      type: TransactionType;
      currency: CurrencyCode;
      categoryId: string | null;
    }) => {
      const cleanKeyword = normalizeAutocompleteText(input.keyword);
      if (cleanKeyword.length < 2) return false;

      const cleanLabel = (input.label ?? input.keyword).trim() || input.keyword.trim();
      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const nextRule: CustomAutocompleteRule = {
        id,
        keyword: cleanKeyword,
        label: cleanLabel,
        type: input.type,
        currency: input.currency,
        categoryId: input.categoryId || null
      };

      const currentRules = state.storageKey === storageKey ? state.rules : readRules(storageKey);
      const filtered = currentRules.filter(
        (r) =>
          !(
            normalizeAutocompleteText(r.keyword) === cleanKeyword &&
            r.type === nextRule.type &&
            r.currency === nextRule.currency
          )
      );

      persist([nextRule, ...filtered]);
      return true;
    },
    [persist, state.rules, state.storageKey, storageKey]
  );

  const removeRule = useCallback(
    (id: string) => {
      const currentRules = state.storageKey === storageKey ? state.rules : readRules(storageKey);
      persist(currentRules.filter((r) => r.id !== id));
    },
    [persist, state.rules, state.storageKey, storageKey]
  );

  return { rules, addRule, removeRule };
}