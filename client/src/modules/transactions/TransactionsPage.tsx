import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { apiRequest } from "../../lib/api";
import type { Category } from "../categories/types";
import { TransactionForm } from "./components/TransactionForm";
import { TransactionFilters } from "./components/TransactionFilters";
import { TransactionTable } from "./components/TransactionTable";
import type { Transaction } from "./types";

export function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [typeFilter, setTypeFilter] = useState<"todos" | "gasto" | "ingreso">("todos");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const [txRes, catRes] = await Promise.all([
        apiRequest<Transaction[]>("/api/transactions"),
        apiRequest<Category[]>("/api/categories")
      ]);
      if (!active) return;

      if (txRes.ok && txRes.data) setTransactions(txRes.data);
      else setError(txRes.error ?? "No se pudieron cargar los movimientos");

      if (catRes.ok && catRes.data) setCategories(catRes.data);
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleDelete(id: string) {
    const res = await apiRequest(`/api/transactions/${id}`, { method: "DELETE" });
    if (res.ok) {
      setTransactions((prev) => prev.filter((item) => item.id !== id));
    }
  }

  const visibleItems =
    typeFilter === "todos"
      ? transactions
      : transactions.filter((tx) => tx.type === typeFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Movimientos</h1>
          <p className="text-sm text-slate-500">Registra y controla tus ingresos y gastos.</p>
        </div>
        <TransactionFilters typeFilter={typeFilter} onChangeType={setTypeFilter} />
      </div>

      <TransactionForm
        categories={categories}
        onCreated={(created) => setTransactions((prev) => [created, ...prev])}
      />

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-10 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : (
        <TransactionTable items={visibleItems} onDelete={(id) => void handleDelete(id)} />
      )}
    </div>
  );
}