import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Calculator, Loader2 } from "lucide-react";
import { apiRequest, invalidateApiCache } from "../../lib/api";
import { getLocalTimeZone, toDayKeyInTimeZone } from "../../lib/date";
import { useAuth } from "../../context/AuthContext";
import { ErrorBanner } from "../../components/FeedbackStates";
import { ConfirmDeleteModal } from "../../components/ConfirmDeleteModal";
import type { Category } from "../categories/types";
import type { CurrencyCode, Transaction } from "../transactions/types";
import type { Debt } from "../debts/types";
import { QuickCaptureFab } from "../transactions/components/QuickCaptureFab";
import { QuickCaptureModal } from "../transactions/components/QuickCaptureModal";
import { TransactionEditModal } from "../transactions/components/TransactionEditModal";
import { RecurringRulesPanel } from "../transactions/components/RecurringRulesPanel";
import { useQuickCapturePrefs } from "../transactions/hooks/useQuickCapturePrefs";
import { useRecurringRules } from "../transactions/hooks/useRecurringRules";
import { SummaryCards, type CurrencyTotals } from "./components/SummaryCards";
import { ChartsSection, type CategorySlice } from "./components/ChartsSection";
import { BudgetComparisonTable } from "./components/BudgetComparisonTable";
import { FinancialSimulatorCard } from "./components/FinancialSimulatorCard";
import { RecentActivityCard } from "./components/RecentActivityCard";
import {
  CreditSimulatorModal,
  type SimulatorPeriodLabel
} from "./components/CreditSimulatorModal";

type PeriodKey = "this_month" | "30d" | "all";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const PERIOD_LABELS: Record<PeriodKey, SimulatorPeriodLabel> = {
  all: "Todo el historial",
  this_month: "Este mes",
  "30d": "Últimos 30 días"
};

interface DashboardPageProps {
  quickOpenSignal?: number;
}

export function DashboardPage({ quickOpenSignal = 0 }: DashboardPageProps) {
  const { user } = useAuth();
  const timeZone = useMemo(() => getLocalTimeZone(), []);
  const defaultCurrency: CurrencyCode =
    (user as { currency?: CurrencyCode } | null)?.currency === "USD" ? "USD" : "COP";

  const { prefs, savePrefs } = useQuickCapturePrefs(user?.id, defaultCurrency);
  const { getImpactForCurrency } = useRecurringRules(user?.id);
  const [activeCurrency, setActiveCurrency] = useState<CurrencyCode>(
    prefs.lastCurrency || defaultCurrency
  );

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [period, setPeriod] = useState<PeriodKey>("all");
  const [anchorNowMs, setAnchorNowMs] = useState<number>(0);
  const [creditModalOpen, setCreditModalOpen] = useState(false);
  const [manualQuickOpen, setManualQuickOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [dismissedSignal, setDismissedSignal] = useState(0);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [errorRequestId, setErrorRequestId] = useState<string | undefined>(undefined);
  const toastTimerRef = useRef<number | null>(null);

  const signalQuickOpen = quickOpenSignal > 0 && quickOpenSignal !== dismissedSignal;
  const quickOpen = manualQuickOpen || signalQuickOpen;

  function closeQuickCapture() {
    setManualQuickOpen(false);
    if (quickOpenSignal > 0) {
      setDismissedSignal(quickOpenSignal);
    }
  }

  function handleSelectCurrency(nextCurrency: CurrencyCode) {
    setActiveCurrency(nextCurrency);
    savePrefs({ ...prefs, lastCurrency: nextCurrency });
  }

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast("");
      toastTimerRef.current = null;
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadDashboard = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) invalidateApiCache("/api/");
    setLoading(true);
    setError("");
    setErrorRequestId(undefined);

    const [txRes, debtRes, catRes] = await Promise.all([
      apiRequest<Transaction[]>("/api/transactions", {
        cache: forceRefresh ? "no-store" : "default"
      }),
      apiRequest<Debt[]>("/api/debts", {
        cache: forceRefresh ? "no-store" : "default"
      }),
      apiRequest<Category[]>("/api/categories", {
        cache: forceRefresh ? "no-store" : "default"
      })
    ]);

    if (txRes.ok && txRes.data) {
      setAnchorNowMs(Date.now());
      setTransactions(txRes.data);
    } else {
      setError(txRes.error ?? "No se pudieron cargar los movimientos");
      setErrorRequestId(txRes.requestId);
    }

    if (debtRes.ok && debtRes.data) setDebts(debtRes.data);
    if (catRes.ok && catRes.data) setCategories(catRes.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      await loadDashboard(false);
      if (!active) return;
    })();
    return () => {
      active = false;
    };
  }, [loadDashboard]);

  const confirmDeleteTransaction = useCallback(async () => {
    if (!deletingTx) return;
    setDeleting(true);

    const res = await apiRequest(`/api/transactions/${deletingTx.id}`, {
      method: "DELETE"
    });
    setDeleting(false);

    if (!res.ok) {
      showToast(res.error ?? "No se pudo eliminar el movimiento.");
      setDeletingTx(null);
      return;
    }

    const deletedId = deletingTx.id;
    invalidateApiCache("/api/transactions");
    setAnchorNowMs(Date.now());
    setTransactions((prev) => prev.filter((item) => item.id !== deletedId));
    setDeletingTx(null);
    showToast("Movimiento eliminado.");
  }, [deletingTx, showToast]);

  const filteredTransactions = useMemo(() => {
    if (period === "all" || !anchorNowMs) return transactions;
    const now = new Date(anchorNowMs);
    const cutoffDate =
      period === "this_month"
        ? new Date(now.getFullYear(), now.getMonth(), 1)
        : new Date(anchorNowMs - THIRTY_DAYS_MS);
    const cutoffKey = toDayKeyInTimeZone(cutoffDate.toISOString(), timeZone);

    return transactions.filter(
      (tx) => toDayKeyInTimeZone(tx.occurred_at, timeZone) >= cutoffKey
    );
  }, [transactions, period, anchorNowMs, timeZone]);

  const recurringImpact = useMemo(
    () => getImpactForCurrency(activeCurrency),
    [getImpactForCurrency, activeCurrency]
  );

  const summary = useMemo(() => {
    const totalsByCurrency: Record<CurrencyCode, CurrencyTotals> = {
      COP: { income: 0, expenses: 0 },
      USD: { income: 0, expenses: 0 }
    };
    const categoryTotals = new Map<string, CategorySlice>();

    for (const tx of filteredTransactions) {
      const amount = Number(tx.amount) || 0;
      const txCurrency: CurrencyCode = tx.currency === "USD" ? "USD" : "COP";

      if (tx.type === "ingreso") {
        totalsByCurrency[txCurrency].income += amount;
      } else {
        totalsByCurrency[txCurrency].expenses += amount;
        if (txCurrency === activeCurrency) {
          const label = tx.category_name ?? "Sin categoría";
          const color = tx.category_color ?? "#94a3b8";
          const prev = categoryTotals.get(label);
          categoryTotals.set(label, {
            name: label,
            value: (prev?.value ?? 0) + amount,
            color
          });
        }
      }
    }

    const totalPendingDebt = debts.reduce((acc, debt) => {
      const debtCurrency: CurrencyCode =
        (debt as Debt & { currency?: CurrencyCode }).currency === "USD" ? "USD" : "COP";
      if (debtCurrency !== activeCurrency) return acc;

      const remaining = (Number(debt.total_amount) || 0) - (Number(debt.paid_amount) || 0);
      return acc + Math.max(remaining, 0);
    }, 0);

    const expensesByCategory = Array.from(categoryTotals.values()).sort(
      (a, b) => b.value - a.value
    );

    const activeTotals = totalsByCurrency[activeCurrency];

    return {
      totalIncome: activeTotals.income,
      totalExpenses: activeTotals.expenses,
      totalPendingDebt,
      expensesByCategory,
      totalsByCurrency
    };
  }, [filteredTransactions, debts, activeCurrency]);

  if (loading) {
    return (
      <div className="flex justify-center py-12 text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  const periodLabel = PERIOD_LABELS[period];

  return (
    <div className="space-y-5 pb-16">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Resumen</h1>
          <p className="text-sm text-slate-500">Vista general de tus finanzas personales.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Moneda activa del panel"
            className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5"
          >
            {(["COP", "USD"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => handleSelectCurrency(code)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                  activeCurrency === code
                    ? "bg-teal-700 text-white"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <select
            value={period}
            onChange={(e) => {
              setAnchorNowMs(Date.now());
              setPeriod(e.target.value as PeriodKey);
            }}
            aria-label="Período del resumen"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
          >
            <option value="all">Todo el historial</option>
            <option value="this_month">Este mes</option>
            <option value="30d">Últimos 30 días</option>
          </select>

          <button
            type="button"
            onClick={() => setCreditModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white transition hover:bg-teal-800"
          >
            <Calculator className="h-3.5 w-3.5" />
            Simular crédito
          </button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
        >
          {toast}
        </div>
      )}

      {error && (
        <ErrorBanner
          message={error}
          requestId={errorRequestId}
          retrying={loading}
          onRetry={() => void loadDashboard(true)}
        />
      )}

      <SummaryCards
        totalIncome={summary.totalIncome}
        totalExpenses={summary.totalExpenses}
        totalPendingDebt={summary.totalPendingDebt}
        currency={activeCurrency}
        totalsByCurrency={summary.totalsByCurrency}
        showSecondaryCurrency={false}
      />

      <RecurringRulesPanel
        userId={user?.id}
        categories={categories}
        currency={activeCurrency}
        currentMonthIncome={summary.totalsByCurrency[activeCurrency].income}
        currentMonthExpenses={summary.totalsByCurrency[activeCurrency].expenses}
        onTransactionCreated={(created) => {
          invalidateApiCache("/api/transactions");
          if (created.currency === "COP" || created.currency === "USD") {
            setActiveCurrency(created.currency);
          }
          setAnchorNowMs(Date.now());
          setTransactions((prev) => [created, ...prev]);
        }}
        onFeedback={showToast}
      />

      <ChartsSection
        totalIncome={summary.totalIncome}
        totalExpenses={summary.totalExpenses}
        expensesByCategory={summary.expensesByCategory}
        currency={activeCurrency}
      />

      <BudgetComparisonTable
        categories={categories}
        transactions={filteredTransactions}
        currency={activeCurrency}
        onEditTransaction={(tx) => setEditingTx(tx)}
        onDeleteTransaction={(tx) => setDeletingTx(tx)}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <FinancialSimulatorCard
          monthlyIncome={summary.totalIncome}
          monthlyExpenses={summary.totalExpenses}
          recurringFixedExpenses={recurringImpact.expenseTotal}
          totalPendingDebt={summary.totalPendingDebt}
          periodLabel={periodLabel}
          currency={activeCurrency}
          onOpenCreditModal={() => setCreditModalOpen(true)}
        />

        <RecentActivityCard
          transactions={filteredTransactions}
          debts={debts}
          currency={activeCurrency}
          onEditTransaction={(tx) => setEditingTx(tx)}
          onDeleteTransaction={(tx) => setDeletingTx(tx)}
        />
      </div>

      {editingTx && (
        <TransactionEditModal
          key={`${editingTx.id}-${editingTx.amount}-${editingTx.occurred_at}`}
          transaction={editingTx}
          categories={categories}
          onClose={() => setEditingTx(null)}
          onSaved={(updated) => {
            invalidateApiCache("/api/transactions");
            setAnchorNowMs(Date.now());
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

      {creditModalOpen && (
        <CreditSimulatorModal
          monthlyIncome={summary.totalIncome}
          monthlyExpenses={summary.totalExpenses}
          recurringFixedExpenses={recurringImpact.expenseTotal}
          totalPendingDebt={summary.totalPendingDebt}
          periodLabel={periodLabel}
          currency={activeCurrency}
          onClose={() => setCreditModalOpen(false)}
          onDebtCreated={(created) => {
            invalidateApiCache("/api/debts");
            setDebts((prev) => [created, ...prev]);
            showToast("Crédito simulado guardado en Deudas.");
          }}
        />
      )}

      <QuickCaptureFab onClick={() => setManualQuickOpen(true)} />

      <QuickCaptureModal
        key={`${quickOpenSignal}-${manualQuickOpen ? "open" : "closed"}-${activeCurrency}`}
        isOpen={quickOpen}
        categories={categories}
        transactions={transactions}
        defaultCurrency={activeCurrency}
        prefs={{ ...prefs, lastCurrency: activeCurrency }}
        onClose={closeQuickCapture}
        onSaved={(created, nextPrefs) => {
          savePrefs(nextPrefs);
          invalidateApiCache("/api/transactions");
          if (created.currency === "COP" || created.currency === "USD") {
            setActiveCurrency(created.currency);
          }
          setAnchorNowMs(Date.now());
          setTransactions((prev) => [created, ...prev]);
          showToast("Movimiento registrado con captura rápida.");
        }}
      />
    </div>
  );
}