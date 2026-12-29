import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { apiRequest } from "../../lib/api";
import type { Transaction } from "../transactions/types";
import type { Debt } from "../debts/types";
import { SummaryCards } from "./components/SummaryCards";
import { ChartsSection } from "./components/ChartsSection";

export function DashboardPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const [txRes, debtRes] = await Promise.all([
        apiRequest<Transaction[]>("/api/transactions"),
        apiRequest<Debt[]>("/api/debts")
      ]);
      if (!active) return;

      if (txRes.ok && txRes.data) setTransactions(txRes.data);
      else setError(txRes.error ?? "No se pudieron cargar los movimientos");

      if (debtRes.ok && debtRes.data) setDebts(debtRes.data);
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const summary = useMemo(() => {
    let totalIncome = 0;
    let totalExpenses = 0;
    const categoryTotals = new Map<string, { value: number; color: string }>();

    for (const tx of transactions) {
      const amount = Number(tx.amount);
      if (tx.type === "ingreso") {
        totalIncome += amount;
      } else {
        totalExpenses += amount;
        const label = tx.category_name ?? "Sin categoría";
        const color = tx.category_color ?? "#94a3b8";
        const prev = categoryTotals.get(label);
        categoryTotals.set(label, {
          value: (prev?.value ?? 0) + amount,
          color
        });
      }
    }

    const totalPendingDebt = debts.reduce((acc, debt) => {
      const remaining = Number(debt.total_amount) - Number(debt.paid_amount);
      return acc + Math.max(remaining, 0);
    }, 0);

    const expensesByCategory = Array.from(categoryTotals.entries()).map(
      ([name, info]) => ({ name, value: info.value, color: info.color })
    );

    return { totalIncome, totalExpenses, totalPendingDebt, expensesByCategory };
  }, [transactions, debts]);

  if (loading) {
    return (
      <div className="flex justify-center py-12 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Resumen</h1>
        <p className="text-sm text-slate-500">Vista general de tus finanzas personales.</p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <SummaryCards
        totalIncome={summary.totalIncome}
        totalExpenses={summary.totalExpenses}
        totalPendingDebt={summary.totalPendingDebt}
      />

      <ChartsSection
        totalIncome={summary.totalIncome}
        totalExpenses={summary.totalExpenses}
        expensesByCategory={summary.expensesByCategory}
      />
    </div>
  );
}