import { useEffect, useMemo, useState } from "react";
import { Calculator, Loader2 } from "lucide-react";
import { apiRequest } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { Category } from "../categories/types";
import type { Transaction } from "../transactions/types";
import type { Debt } from "../debts/types";
import { SummaryCards } from "./components/SummaryCards";
import { ChartsSection, type CategorySlice } from "./components/ChartsSection";
import { BudgetComparisonTable } from "./components/BudgetComparisonTable";
import { FinancialSimulatorCard } from "./components/FinancialSimulatorCard";
import { RecentActivityCard } from "./components/RecentActivityCard";
import { CreditSimulatorModal } from "./components/CreditSimulatorModal";

type PeriodKey = "this_month" | "30d" | "all";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function DashboardPage() {
  const { user } = useAuth();
  const currency: "COP" | "USD" =
    (user as { currency?: "COP" | "USD" } | null)?.currency === "USD" ? "USD" : "COP";

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [period, setPeriod] = useState<PeriodKey>("all");
  const [anchorNowMs, setAnchorNowMs] = useState<number>(0);
  const [creditModalOpen, setCreditModalOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const [txRes, debtRes, catRes] = await Promise.all([
        apiRequest<Transaction[]>("/api/transactions"),
        apiRequest<Debt[]>("/api/debts"),
        apiRequest<Category[]>("/api/categories")
      ]);
      if (!active) return;

      if (txRes.ok && txRes.data) {
        setAnchorNowMs(Date.now());
        setTransactions(txRes.data);
      } else {
        setError(txRes.error ?? "No se pudieron cargar los movimientos");
      }

      if (debtRes.ok && debtRes.data) setDebts(debtRes.data);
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

  const filteredTransactions = useMemo(() => {
    if (period === "all" || !anchorNowMs) return transactions;
    const now = new Date(anchorNowMs);
    const cutoff =
      period === "this_month"
        ? new Date(now.getFullYear(), now.getMonth(), 1)
        : new Date(anchorNowMs - THIRTY_DAYS_MS);

    return transactions.filter((tx) => new Date(tx.occurred_at) >= cutoff);
  }, [transactions, period, anchorNowMs]);

  const summary = useMemo(() => {
    let totalIncome = 0;
    let totalExpenses = 0;
    const categoryTotals = new Map<string, CategorySlice>();

    for (const tx of filteredTransactions) {
      const amount = Number(tx.amount) || 0;
      if (tx.type === "ingreso") {
        totalIncome += amount;
      } else {
        totalExpenses += amount;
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

    const totalPendingDebt = debts.reduce((acc, debt) => {
      const remaining = (Number(debt.total_amount) || 0) - (Number(debt.paid_amount) || 0);
      return acc + Math.max(remaining, 0);
    }, 0);

    const expensesByCategory = Array.from(categoryTotals.values()).sort(
      (a, b) => b.value - a.value
    );

    return { totalIncome, totalExpenses, totalPendingDebt, expensesByCategory };
  }, [filteredTransactions, debts]);

  if (loading) {
    return (
      <div className="flex justify-center py-12 text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Resumen</h1>
          <p className="text-sm text-slate-500">Vista general de tus finanzas personales.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          {toast}
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <SummaryCards
        totalIncome={summary.totalIncome}
        totalExpenses={summary.totalExpenses}
        totalPendingDebt={summary.totalPendingDebt}
        currency={currency}
      />

      <ChartsSection
        totalIncome={summary.totalIncome}
        totalExpenses={summary.totalExpenses}
        expensesByCategory={summary.expensesByCategory}
        currency={currency}
      />

      <BudgetComparisonTable
        categories={categories}
        transactions={filteredTransactions}
        currency={currency}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <FinancialSimulatorCard
          monthlyIncome={summary.totalIncome}
          monthlyExpenses={summary.totalExpenses}
          totalPendingDebt={summary.totalPendingDebt}
          currency={currency}
          onOpenCreditModal={() => setCreditModalOpen(true)}
        />

        <RecentActivityCard
          transactions={filteredTransactions}
          debts={debts}
          currency={currency}
        />
      </div>

      {creditModalOpen && (
        <CreditSimulatorModal
          monthlyIncome={summary.totalIncome}
          monthlyExpenses={summary.totalExpenses}
          currency={currency}
          onClose={() => setCreditModalOpen(false)}
          onDebtCreated={(created) => {
            setDebts((prev) => [created, ...prev]);
            showToast("Crédito simulado guardado en Deudas.");
          }}
        />
      )}
    </div>
  );
}