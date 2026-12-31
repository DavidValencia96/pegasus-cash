import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest, invalidateApiCache } from "../../lib/api";
import { getLocalTimeZone, toDayKeyInTimeZone } from "../../lib/date";
import { useAuth } from "../../context/AuthContext";
import type { NavTab } from "../../components/Sidebar";
import { ErrorBanner, TransactionsSkeleton } from "../../components/FeedbackStates";
import { ConfirmDeleteModal } from "../../components/ConfirmDeleteModal";
import type { Category } from "../categories/types";
import { TransactionForm } from "./components/TransactionForm";
import { TransactionFilters } from "./components/TransactionFilters";
import { TransactionTable } from "./components/TransactionTable";
import { TransactionEditModal } from "./components/TransactionEditModal";
import { RecurringRulesPanel } from "./components/RecurringRulesPanel";
import { QuickCaptureFab } from "./components/QuickCaptureFab";
import { QuickCaptureModal } from "./components/QuickCaptureModal";
import { useQuickCapturePrefs, type CurrencyCode } from "./hooks/useQuickCapturePrefs";
import type {
  DateRangeFilter,
  PeriodFilter,
  Transaction,
  TransactionFilterType
} from "./types";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function resolveTxCurrency(tx: Transaction): CurrencyCode {
  return tx.currency === "USD" ? "USD" : "COP";
}

function readInitialUrlFilters(): {
  type: TransactionFilterType;
  period: PeriodFilter;
  dateRange: DateRangeFilter;
} {
  if (typeof window === "undefined") {
    return { type: "todos", period: "this_month", dateRange: { from: "", to: "" } };
  }
  const params = new URLSearchParams(window.location.search);
  const rawType = params.get("type");
  const type: TransactionFilterType =
    rawType === "ingreso" || rawType === "gasto" || rawType === "todos" ? rawType : "todos";

  const rawPeriod = params.get("period");
  const period: PeriodFilter =
    rawPeriod === "this_month" ||
    rawPeriod === "30d" ||
    rawPeriod === "all" ||
    rawPeriod === "custom"
      ? rawPeriod
      : "this_month";

  return {
    type,
    period,
    dateRange: {
      from: params.get("from") ?? "",
      to: params.get("to") ?? ""
    }
  };
}

function syncUrlFilters(
  type: TransactionFilterType,
  period: PeriodFilter,
  dateRange: DateRangeFilter
): void {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  params.set("type", type);
  params.set("period", period);
  if (period === "custom" && dateRange.from) params.set("from", dateRange.from);
  else params.delete("from");
  if (period === "custom" && dateRange.to) params.set("to", dateRange.to);
  else params.delete("to");

  const nextQuery = params.toString();
  const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`;
  window.history.replaceState(null, "", nextUrl);
}

interface TransactionsPageProps {
  quickOpenSignal?: number;
  onNavigateTab?: (tab: NavTab) => void;
}

export function TransactionsPage({
  quickOpenSignal = 0,
  onNavigateTab
}: TransactionsPageProps) {
  const { user } = useAuth();
  const timeZone = useMemo(() => getLocalTimeZone(), []);
  const defaultCurrency: CurrencyCode =
    (user as { currency?: CurrencyCode } | null)?.currency === "USD" ? "USD" : "COP";

  const { prefs, savePrefs } = useQuickCapturePrefs(user?.id, defaultCurrency);
  const [currencyOverride, setCurrencyOverride] = useState<CurrencyCode | null>(null);
  const currency: CurrencyCode = currencyOverride ?? (prefs.lastCurrency || defaultCurrency);

  const initialFilters = useMemo(() => readInitialUrlFilters(), []);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [typeFilter, setTypeFilter] = useState<TransactionFilterType>(initialFilters.type);
  const [period, setPeriod] = useState<PeriodFilter>(initialFilters.period);
  const [dateRange, setDateRange] = useState<DateRangeFilter>(initialFilters.dateRange);
  const [anchorTimeMs, setAnchorTimeMs] = useState<number>(0);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [manualQuickOpen, setManualQuickOpen] = useState(false);
  const [dismissedSignal, setDismissedSignal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [errorRequestId, setErrorRequestId] = useState<string | undefined>(undefined);
  const [toast, setToast] = useState("");

  const signalQuickOpen = quickOpenSignal > 0 && quickOpenSignal !== dismissedSignal;
  const quickOpen = manualQuickOpen || signalQuickOpen;

  function closeQuickCapture() {
    setManualQuickOpen(false);
    if (quickOpenSignal > 0) {
      setDismissedSignal(quickOpenSignal);
    }
  }

  const loadData = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) invalidateApiCache("/api/");
    setLoading(true);
    setError("");
    setErrorRequestId(undefined);

    const [txRes, catRes] = await Promise.all([
      apiRequest<Transaction[]>("/api/transactions", {
        cache: forceRefresh ? "no-store" : "default"
      }),
      apiRequest<Category[]>("/api/categories", {
        cache: forceRefresh ? "no-store" : "default"
      })
    ]);

    if (txRes.ok && txRes.data) {
      setAnchorTimeMs(Date.now());
      setTransactions(txRes.data);
    } else {
      setError(txRes.error ?? "No se pudieron cargar los movimientos");
      setErrorRequestId(txRes.requestId);
    }

    if (catRes.ok && catRes.data) setCategories(catRes.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      await loadData(false);
      if (!active) return;
    })();
    return () => {
      active = false;
    };
  }, [loadData]);

  useEffect(() => {
    function onPopState() {
      const next = readInitialUrlFilters();
      setTypeFilter(next.type);
      setPeriod(next.period);
      setDateRange(next.dateRange);
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function handleCurrencySwitch(nextCurrency: CurrencyCode) {
    setCurrencyOverride(nextCurrency);
    savePrefs({ ...prefs, lastCurrency: nextCurrency });
  }

  function updateTypeFilter(next: TransactionFilterType) {
    setTypeFilter(next);
    syncUrlFilters(next, period, dateRange);
  }

  function updatePeriod(next: PeriodFilter) {
    setAnchorTimeMs(Date.now());
    setPeriod(next);
    syncUrlFilters(typeFilter, next, dateRange);
  }

  function updateDateRange(next: DateRangeFilter) {
    const nextPeriod: PeriodFilter = next.from || next.to ? "custom" : period;
    setDateRange(next);
    if (nextPeriod !== period) {
      setPeriod(nextPeriod);
    }
    syncUrlFilters(typeFilter, nextPeriod, next);
  }

  function handleGoToDebts() {
    if (onNavigateTab) {
      onNavigateTab("debts");
      return;
    }
    window.dispatchEvent(
      new CustomEvent<{ tab: NavTab }>("pegasus:navigate", { detail: { tab: "debts" } })
    );
  }

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2800);
  }

  async function confirmDeleteTransaction() {
    if (!deletingTx) return;
    setError("");
    setErrorRequestId(undefined);
    setDeleting(true);

    const res = await apiRequest(`/api/transactions/${deletingTx.id}`, {
      method: "DELETE"
    });
    setDeleting(false);

    if (res.ok) {
      const deletedId = deletingTx.id;
      invalidateApiCache("/api/transactions");
      setTransactions((prev) => prev.filter((item) => item.id !== deletedId));
      setDeletingTx(null);
      showToast("Movimiento eliminado.");
    } else {
      setError(res.error ?? "No se pudo eliminar el movimiento.");
      setErrorRequestId(res.requestId);
      setDeletingTx(null);
    }
  }

  const currencyTransactions = useMemo(
    () => transactions.filter((tx) => resolveTxCurrency(tx) === currency),
    [transactions, currency]
  );

  const periodItems = useMemo(() => {
    if (period === "all") return currencyTransactions;

    if (period === "custom") {
      return currencyTransactions.filter((tx) => {
        const day = toDayKeyInTimeZone(tx.occurred_at, timeZone);
        if (dateRange.from && day < dateRange.from) return false;
        if (dateRange.to && day > dateRange.to) return false;
        return true;
      });
    }

    if (!anchorTimeMs) return currencyTransactions;
    const now = new Date(anchorTimeMs);
    const cutoffDate =
      period === "this_month"
        ? new Date(now.getFullYear(), now.getMonth(), 1)
        : new Date(anchorTimeMs - THIRTY_DAYS_MS);
    const cutoffKey = toDayKeyInTimeZone(cutoffDate.toISOString(), timeZone);

    return currencyTransactions.filter(
      (tx) => toDayKeyInTimeZone(tx.occurred_at, timeZone) >= cutoffKey
    );
  }, [currencyTransactions, period, dateRange, anchorTimeMs, timeZone]);

  const { incomeTotal, expenseTotal } = useMemo(() => {
    return periodItems.reduce(
      (acc, tx) => {
        const val = Number(tx.amount) || 0;
        if (tx.type === "ingreso") acc.incomeTotal += val;
        else acc.expenseTotal += val;
        return acc;
      },
      { incomeTotal: 0, expenseTotal: 0 }
    );
  }, [periodItems]);

  const visibleItems = useMemo(() => {
    if (typeFilter === "todos") return periodItems;
    return periodItems.filter((tx) => tx.type === typeFilter);
  }, [periodItems, typeFilter]);

  return (
    <div className="space-y-5 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Movimientos</h1>
          <p className="text-sm text-slate-500">Registra y controla tus ingresos y gastos.</p>
        </div>

        <div
          role="group"
          aria-label="Filtrar movimientos por moneda"
          className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5"
        >
          {(["COP", "USD"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => handleCurrencySwitch(code)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                currency === code
                  ? "bg-teal-700 text-white"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      <TransactionFilters
        typeFilter={typeFilter}
        onChangeType={updateTypeFilter}
        period={period}
        onChangePeriod={updatePeriod}
        dateRange={dateRange}
        onChangeDateRange={updateDateRange}
        incomeTotal={incomeTotal}
        expenseTotal={expenseTotal}
        currency={currency}
        onGoToDebts={handleGoToDebts}
      />

      <RecurringRulesPanel
        userId={user?.id}
        categories={categories}
        currency={currency}
        currentMonthIncome={incomeTotal}
        currentMonthExpenses={expenseTotal}
        onTransactionCreated={(created) => {
          setAnchorTimeMs(Date.now());
          setTransactions((prev) => [created, ...prev]);
        }}
        onFeedback={showToast}
      />

      <TransactionForm
        key={`${currency}-${prefs.lastType}`}
        categories={categories}
        transactions={currencyTransactions}
        currency={currency}
        prefs={prefs}
        onPrefsChange={(nextPrefs) => {
          setCurrencyOverride(nextPrefs.lastCurrency);
          savePrefs(nextPrefs);
        }}
        onCreated={(created) => {
          setAnchorTimeMs(Date.now());
          setTransactions((prev) => [created, ...prev]);
          showToast("Movimiento registrado.");
        }}
      />

      {toast && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          {toast}
        </div>
      )}

      {error && (
        <ErrorBanner
          message={error}
          requestId={errorRequestId}
          retrying={loading}
          onRetry={() => void loadData(true)}
        />
      )}

      {loading ? (
        <TransactionsSkeleton />
      ) : (
        <TransactionTable
          items={visibleItems}
          allCurrencyItems={currencyTransactions}
          currency={currency}
          onEdit={(tx) => setEditingTx(tx)}
          onDelete={(id) => {
            const target = transactions.find((t) => t.id === id) ?? null;
            if (target) setDeletingTx(target);
          }}
        />
      )}

      {editingTx && (
        <TransactionEditModal
          transaction={editingTx}
          categories={categories}
          transactions={currencyTransactions}
          currency={currency}
          onClose={() => setEditingTx(null)}
          onSaved={(updated) => {
            setTransactions((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
            showToast("Movimiento actualizado.");
          }}
        />
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deletingTx)}
        title="Eliminar movimiento"
        description="Esta acción eliminará el movimiento de forma permanente."
        itemLabel={deletingTx?.description}
        loading={deleting}
        onClose={() => setDeletingTx(null)}
        onConfirm={() => void confirmDeleteTransaction()}
      />

      <QuickCaptureFab onClick={() => setManualQuickOpen(true)} />

      <QuickCaptureModal
        key={`${quickOpenSignal}-${manualQuickOpen ? "open" : "closed"}-${currency}`}
        isOpen={quickOpen}
        categories={categories}
        transactions={currencyTransactions}
        defaultCurrency={currency}
        prefs={{ ...prefs, lastCurrency: currency }}
        onClose={closeQuickCapture}
        onSaved={(created, nextPrefs) => {
          setCurrencyOverride(nextPrefs.lastCurrency);
          savePrefs(nextPrefs);
          setAnchorTimeMs(Date.now());
          setTransactions((prev) => [created, ...prev]);
          showToast("Movimiento registrado con captura rápida.");
        }}
      />
    </div>
  );
}