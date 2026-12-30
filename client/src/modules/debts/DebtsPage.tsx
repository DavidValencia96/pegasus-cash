import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { apiRequest } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { Category } from "../categories/types";
import { DebtForm } from "./components/DebtForm";
import { DebtFilters } from "./components/DebtFilters";
import { DebtList } from "./components/DebtList";
import { DebtEditModal } from "./components/DebtEditModal";
import type { Debt, DebtFilterStatus, DebtSortBy } from "./types";

export function DebtsPage() {
  const { user } = useAuth();
  const currency: "COP" | "USD" =
    (user as { currency?: "COP" | "USD" } | null)?.currency === "USD" ? "USD" : "COP";

  const [debts, setDebts] = useState<Debt[]>([]);
  const [anchorNowMs, setAnchorNowMs] = useState<number>(0);
  const [debtCategoryId, setDebtCategoryId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<DebtFilterStatus>("todas");
  const [sortBy, setSortBy] = useState<DebtSortBy>("due_date");
  const [search, setSearch] = useState("");
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const [debtsRes, catsRes] = await Promise.all([
        apiRequest<Debt[]>("/api/debts"),
        apiRequest<Category[]>("/api/categories")
      ]);
      if (!active) return;

      if (debtsRes.ok && debtsRes.data) {
        setAnchorNowMs(Date.now());
        setDebts(debtsRes.data);
      } else {
        setError(debtsRes.error ?? "No se pudieron cargar las deudas");
      }

      if (catsRes.ok && catsRes.data) {
        const linkedDebtCat = catsRes.data.find((c) => c.type === "deuda");
        setDebtCategoryId(linkedDebtCat?.id ?? null);
      }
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
    const res = await apiRequest(`/api/debts/${id}`, { method: "DELETE" });
    if (res.ok) {
      setAnchorNowMs(Date.now());
      setDebts((prev) => prev.filter((item) => item.id !== id));
      showToast("Deuda eliminada.");
    } else {
      setError(res.error ?? "No se pudo eliminar la deuda.");
    }
  }

  async function handleAddPayment(
    debt: Debt,
    amount: number,
    options: { recordAsExpense: boolean }
  ) {
    const newPaidAmount = Number(debt.paid_amount) + amount;
    const res = await apiRequest<Debt>(`/api/debts/${debt.id}`, {
      method: "PATCH",
      body: JSON.stringify({ paidAmount: newPaidAmount })
    });

    if (!res.ok || !res.data) {
      return { ok: false, error: res.error ?? "No se pudo registrar el abono" };
    }

    if (options.recordAsExpense) {
      await apiRequest("/api/transactions", {
        method: "POST",
        body: JSON.stringify({
          type: "gasto",
          amount,
          description: `Abono deuda: ${debt.creditor}`,
          categoryId: debt.category_id ?? debtCategoryId
        })
      });
    }

    setAnchorNowMs(Date.now());
    setDebts((prev) => prev.map((item) => (item.id === debt.id ? res.data! : item)));
    showToast(
      options.recordAsExpense
        ? "Abono registrado y reflejado en Movimientos."
        : "Abono registrado."
    );
    return { ok: true };
  }

  const visibleDebts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = debts.filter((debt) => {
      if (statusFilter === "pagada" && debt.status !== "pagada") return false;
      if (statusFilter === "pendiente" && debt.status === "pagada") return false;
      if (q && !debt.creditor.toLowerCase().includes(q)) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      const pendingA = Math.max((Number(a.total_amount) || 0) - (Number(a.paid_amount) || 0), 0);
      const pendingB = Math.max((Number(b.total_amount) || 0) - (Number(b.paid_amount) || 0), 0);

      if (sortBy === "snowball") return pendingA - pendingB;
      if (sortBy === "highest_balance") return pendingB - pendingA;

      const dateA = a.due_date ? new Date(a.due_date).getTime() : Number.MAX_SAFE_INTEGER;
      const dateB = b.due_date ? new Date(b.due_date).getTime() : Number.MAX_SAFE_INTEGER;
      return dateA - dateB;
    });
  }, [debts, statusFilter, search, sortBy]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Deudas</h1>
        <p className="text-sm text-slate-500">
          Haz seguimiento a tus saldos, abonos y fechas de vencimiento.
        </p>
      </div>

      <DebtFilters
        debts={debts}
        anchorNowMs={anchorNowMs}
        statusFilter={statusFilter}
        onChangeStatus={setStatusFilter}
        sortBy={sortBy}
        onChangeSortBy={setSortBy}
        search={search}
        onChangeSearch={setSearch}
        currency={currency}
      />

      <DebtForm
        currency={currency}
        onCreated={(created) => {
          setAnchorNowMs(Date.now());
          setDebts((prev) => [created, ...prev]);
          showToast("Deuda registrada.");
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
        <DebtList
          items={visibleDebts}
          anchorNowMs={anchorNowMs}
          currency={currency}
          onEdit={(debt) => setEditingDebt(debt)}
          onDelete={(id) => void handleDelete(id)}
          onAddPayment={handleAddPayment}
        />
      )}

      {editingDebt && (
        <DebtEditModal
          debt={editingDebt}
          currency={currency}
          onClose={() => setEditingDebt(null)}
          onSaved={(updated) => {
            setAnchorNowMs(Date.now());
            setDebts((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
            showToast("Deuda actualizada.");
          }}
        />
      )}
    </div>
  );
}