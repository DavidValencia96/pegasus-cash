import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { apiRequest } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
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

function toLocalDayKey(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

interface TransactionsPageProps {
  quickOpenSignal?: number;
}

export function TransactionsPage({ quickOpenSignal = 0 }: TransactionsPageProps) {
  const { user } = useAuth();
  const defaultCurrency: CurrencyCode =
    (user as { currency?: CurrencyCode } | null)?.currency === "USD" ? "USD" : "COP";

  const { prefs, savePrefs } = useQuickCapturePrefs(user?.id, defaultCurrency);
  const currency: CurrencyCode = prefs.lastCurrency || defaultCurrency;

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [typeFilter, setTypeFilter] = useState<TransactionFilterType>("todos");
  const [period, setPeriod] = useState<PeriodFilter>("this_month");
  const [dateRange, setDateRange] = useState<DateRangeFilter>({ from: "", to: "" });
  const [anchorTimeMs, setAnchorTimeMs] = useState<number>(0);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [manualQuickOpen, setManualQuickOpen] = useState(false);
  const [dismissedSignal, setDismissedSignal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const signalQuickOpen = quickOpenSignal > 0 && quickOpenSignal !== dismissedSignal;
  const quickOpen = manualQuickOpen || signalQuickOpen;

  function closeQuickCapture() {
    setManualQuickOpen(false);
    if (quickOpenSignal > 0) {
      setDismissedSignal(quickOpenSignal);
    }
  }

  useEffect(() => {
    let active = true;
    async function load() {
      const [txRes, catRes] = await Promise.all([
        apiRequest<Transaction[]>("/api/transactions"),
        apiRequest<Category[]>("/api/categories")
      ]);
      if (!active) return;

      if (txRes.ok && txRes.data) {
        setAnchorTimeMs(Date.now());
        setTransactions(txRes.data);
      } else {
        setError(txRes.error ?? "No se pudieron cargar los movimientos");
      }

      if (catRes.ok && catRes.data) setCategories(catRes.data);
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2800);
  }

  async function handleDelete(id: string) {
    setError("");
    const res = await apiRequest(`/api/transactions/${id}`, { method: "DELETE" });
    if (res.ok) {
      setTransactions((prev) => prev.filter((item) => item.id !== id));
      showToast("Movimiento eliminado.");
    } else {
      setError(res.error ?? "No se pudo eliminar el movimiento.");
    }
  }

  const periodItems = useMemo(() => {
    if (period === "all") return transactions;

    if (period === "custom") {
      return transactions.filter((tx) => {
        const day = toLocalDayKey(tx.occurred_at);
        if (dateRange.from && day < dateRange.from) return false;
        if (dateRange.to && day > dateRange.to) return false;
        return true;
      });
    }

    if (!anchorTimeMs) return transactions;
    const now = new Date(anchorTimeMs);
    const cutoff =
      period === "this_month"
        ? new Date(now.getFullYear(), now.getMonth(), 1)
        : new Date(anchorTimeMs - THIRTY_DAYS_MS);

    return transactions.filter((tx) => new Date(tx.occurred_at) >= cutoff);
  }, [transactions, period, dateRange, anchorTimeMs]);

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
    <div className="space-y-5 pb-16">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Movimientos</h1>
          <p className="text-sm text-slate-500">Registra y controla tus ingresos y gastos.</p>
        </div>
      </div>

      <TransactionFilters
        typeFilter={typeFilter}
        onChangeType={setTypeFilter}
        period={period}
        onChangePeriod={(nextPeriod) => {
          setAnchorTimeMs(Date.now());
          setPeriod(nextPeriod);
        }}
        dateRange={dateRange}
        onChangeDateRange={setDateRange}
        incomeTotal={incomeTotal}
        expenseTotal={expenseTotal}
        currency={currency}
      />

      <RecurringRulesPanel
        userId={user?.id}
        categories={categories}
        currency={currency}
        onCurrencyChange={(nextCurrency) =>
          savePrefs({ ...prefs, lastCurrency: nextCurrency })
        }
        currentMonthIncome={incomeTotal}
        currentMonthExpenses={expenseTotal}
        onTransactionCreated={(created) => {
          setAnchorTimeMs(Date.now());
          setTransactions((prev) => [created, ...prev]);
        }}
        onFeedback={showToast}
      />

      <TransactionForm
        key={`${prefs.lastType}-${prefs.lastCategoryId ?? ""}-${prefs.lastCurrency}`}
        categories={categories}
        transactions={transactions}
        currency={defaultCurrency}
        prefs={prefs}
        onPrefsChange={savePrefs}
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

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-10 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : (
        <TransactionTable
          items={visibleItems}
          currency={currency}
          onEdit={(tx) => setEditingTx(tx)}
          onDelete={(id) => void handleDelete(id)}
        />
      )}

      {editingTx && (
        <TransactionEditModal
          transaction={editingTx}
          categories={categories}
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

      <QuickCaptureFab onClick={() => setManualQuickOpen(true)} />

      <QuickCaptureModal
        key={`${quickOpenSignal}-${prefs.lastType}-${prefs.lastCategoryId ?? ""}-${prefs.lastCurrency}`}
        isOpen={quickOpen}
        categories={categories}
        transactions={transactions}
        defaultCurrency={defaultCurrency}
        prefs={prefs}
        onClose={closeQuickCapture}
        onSaved={(created, nextPrefs) => {
          savePrefs(nextPrefs);
          setAnchorTimeMs(Date.now());
          setTransactions((prev) => [created, ...prev]);
          showToast("Movimiento registrado con captura rápida.");
        }}
      />
    </div>
  );
}