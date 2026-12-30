import { useCallback, useMemo, useState } from "react";
import { apiRequest } from "../../../lib/api";
import type { CurrencyCode, Transaction, TransactionType } from "../types";

export type RecurrenceFrequency = "mensual" | "quincenal" | "semanal";

export interface RecurringRule {
  id: string;
  description: string;
  type: TransactionType;
  amount: number;
  currency: CurrencyCode;
  categoryId: string | null;
  frequency: RecurrenceFrequency;
  dayOfMonth: number; // 1..28 para mensual/quincenal
  active: boolean;
  lastAppliedPeriod: string | null; // YYYY-MM (o YYYY-MM-W# para semanal)
  createdAt: string;
}

export interface MonthlyRecurringImpact {
  currency: CurrencyCode;
  periodKey: string; // YYYY-MM
  expenseTotal: number;
  incomeTotal: number;
  netImpact: number;
  pendingCount: number;
  activeCount: number;
}

const STORAGE_PREFIX = "pegasus:recurring-rules:";
const MAX_RULES = 40;

function getStorageKey(userId?: string | null): string {
  return `${STORAGE_PREFIX}${userId ?? "anon"}`;
}

export function getCurrentPeriodKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function getExpectedOccurrencesInMonth(
  rule: RecurringRule,
  date = new Date()
): number {
  if (!rule.active) return 0;
  const year = date.getFullYear();
  const month = date.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  if (rule.frequency === "mensual") return 1;
  if (rule.frequency === "quincenal") return 2;

  // Semanal: conteo aproximado de ocurrencias en el mes actual
  const clampedDay = Math.min(Math.max(rule.dayOfMonth || 1, 1), daysInMonth);
  const firstWeekday = new Date(year, month, 1).getDay();
  const targetWeekday = new Date(year, month, clampedDay).getDay();
  const diff = (targetWeekday - firstWeekday + 7) % 7;
  const firstOccurrence = 1 + diff;
  return Math.floor((daysInMonth - firstOccurrence) / 7) + 1;
}

function readRules(storageKey: string): RecurringRule[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecurringRule =>
          Boolean(item) &&
          typeof item.id === "string" &&
          typeof item.description === "string" &&
          (item.type === "gasto" || item.type === "ingreso") &&
          typeof item.amount === "number" &&
          Number.isFinite(item.amount) &&
          item.amount > 0 &&
          (item.currency === "COP" || item.currency === "USD")
      )
      .slice(0, MAX_RULES);
  } catch {
    return [];
  }
}

export function useRecurringRules(userId?: string | null) {
  const storageKey = getStorageKey(userId);
  const [state, setState] = useState<{
    storageKey: string;
    rules: RecurringRule[];
  }>(() => ({
    storageKey,
    rules: readRules(storageKey)
  }));

  const [applying, setApplying] = useState(false);

  const rules = state.storageKey === storageKey ? state.rules : readRules(storageKey);

  const persist = useCallback(
    (next: RecurringRule[]) => {
      const clamped = next.slice(0, MAX_RULES);
      setState({ storageKey, rules: clamped });
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(clamped));
        } catch {
          // Ignorar errores de cuota/privacidad
        }
      }
    },
    [storageKey]
  );

  const addRule = useCallback(
    (input: {
      description: string;
      type: TransactionType;
      amount: number;
      currency: CurrencyCode;
      categoryId: string | null;
      frequency: RecurrenceFrequency;
      dayOfMonth: number;
    }) => {
      const cleanDesc = input.description.trim();
      if (cleanDesc.length < 2 || !Number.isFinite(input.amount) || input.amount <= 0) {
        return false;
      }

      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const nextRule: RecurringRule = {
        id,
        description: cleanDesc,
        type: input.type,
        amount: input.amount,
        currency: input.currency,
        categoryId: input.categoryId || null,
        frequency: input.frequency,
        dayOfMonth: Math.min(Math.max(Math.round(input.dayOfMonth || 1), 1), 28),
        active: true,
        lastAppliedPeriod: null,
        createdAt: new Date().toISOString()
      };

      const currentRules = state.storageKey === storageKey ? state.rules : readRules(storageKey);
      persist([nextRule, ...currentRules]);
      return true;
    },
    [persist, state.rules, state.storageKey, storageKey]
  );

  const toggleRule = useCallback(
    (id: string) => {
      const currentRules = state.storageKey === storageKey ? state.rules : readRules(storageKey);
      persist(currentRules.map((r) => (r.id === id ? { ...r, active: !r.active } : r)));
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

  const periodKey = getCurrentPeriodKey();

  const pendingRules = useMemo(
    () => rules.filter((r) => r.active && r.lastAppliedPeriod !== periodKey),
    [rules, periodKey]
  );

  const getImpactForCurrency = useCallback(
    (currency: CurrencyCode): MonthlyRecurringImpact => {
      const matching = rules.filter((r) => r.active && r.currency === currency);
      let expenseTotal = 0;
      let incomeTotal = 0;
      let pendingCount = 0;

      for (const rule of matching) {
        const occurrences = getExpectedOccurrencesInMonth(rule);
        const total = rule.amount * occurrences;
        if (rule.type === "ingreso") incomeTotal += total;
        else expenseTotal += total;
        if (rule.lastAppliedPeriod !== periodKey) pendingCount += 1;
      }

      return {
        currency,
        periodKey,
        expenseTotal,
        incomeTotal,
        netImpact: incomeTotal - expenseTotal,
        pendingCount,
        activeCount: matching.length
      };
    },
    [rules, periodKey]
  );

  const applyPendingForCurrency = useCallback(
    async (
      currency: CurrencyCode,
      onCreated: (tx: Transaction) => void
    ): Promise<{ applied: number; failed: number }> => {
      const currentRules = state.storageKey === storageKey ? state.rules : readRules(storageKey);
      const targets = currentRules.filter(
        (r) => r.active && r.currency === currency && r.lastAppliedPeriod !== periodKey
      );
      if (targets.length === 0) return { applied: 0, failed: 0 };

      setApplying(true);
      let applied = 0;
      let failed = 0;
      const appliedIds = new Set<string>();

      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      for (const rule of targets) {
        const day = Math.min(Math.max(rule.dayOfMonth || 1, 1), daysInMonth);
        const occurredAt = `${periodKey}-${String(day).padStart(2, "0")}`;

        const res = await apiRequest<Transaction>("/api/transactions", {
          method: "POST",
          body: JSON.stringify({
            type: rule.type,
            amount: rule.amount,
            currency: rule.currency,
            description: rule.description,
            categoryId: rule.categoryId || null,
            occurredAt
          })
        });

        if (res.ok && res.data) {
          applied += 1;
          appliedIds.add(rule.id);
          onCreated(res.data);
        } else {
          failed += 1;
        }
      }

      if (appliedIds.size > 0) {
        persist(
          currentRules.map((r) =>
            appliedIds.has(r.id) ? { ...r, lastAppliedPeriod: periodKey } : r
          )
        );
      }

      setApplying(false);
      return { applied, failed };
    },
    [persist, periodKey, state.rules, state.storageKey, storageKey]
  );

  return {
    rules,
    pendingRules,
    periodKey,
    applying,
    addRule,
    toggleRule,
    removeRule,
    getImpactForCurrency,
    applyPendingForCurrency
  };
}