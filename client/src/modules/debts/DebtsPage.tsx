import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { apiRequest } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { Category } from "../categories/types";
import { DebtForm } from "./components/DebtForm";
import { DebtFilters } from "./components/DebtFilters";
import { DebtList } from "./components/DebtList";
import { DebtEditModal } from "./components/DebtEditModal";
import type { Debt, DebtFilterStatus, DebtSortBy } from "./types";

type CurrencyCode = "COP" | "USD";

function resolveDebtCurrency(debt: Debt): CurrencyCode {
  return debt.currency === "USD" ? "USD" : "COP";
}

function roundMoney(value: number, currency: CurrencyCode): number {
  if (!Number.isFinite(value)) return 0;
  return currency === "USD" ? Math.round(value * 100) / 100 : Math.round(value);
}

async function fetchDebtsBundle(): Promise<{
  debts: Debt[];
  debtCategoryId: string | null;
  error: string;
}> {
  const [debtsRes, catsRes] = await Promise.all([
    apiRequest<Debt[]>("/api/debts", { cache: "no-store" }),
    apiRequest<Category[]>("/api/categories", { cache: "no-store" })
  ]);

  const debtCategoryId =
    catsRes.ok && catsRes.data
      ? catsRes.data.find((c) => c.type === "deuda")?.id ?? null
      : null;

  if (debtsRes.ok && debtsRes.data) {
    return { debts: debtsRes.data, debtCategoryId, error: "" };
  }

  return {
    debts: [],
    debtCategoryId,
    error: debtsRes.error ?? "No se pudieron cargar las deudas"
  };
}

export function DebtsPage() {
  const { user } = useAuth();
  const userId = (user as { id?: string } | null)?.id ?? "";
  const profileCurrency: CurrencyCode =
    (user as { currency?: CurrencyCode } | null)?.currency === "USD" ? "USD" : "COP";

  const [currencyOverride, setCurrencyOverride] = useState<CurrencyCode | null>(null);
  const currency: CurrencyCode = currencyOverride ?? profileCurrency;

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
  const toastTimerRef = useRef<number | null>(null);
  const prevUserIdRef = useRef<string>(userId);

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

  useEffect(() => {
    if (prevUserIdRef.current !== userId) {
      prevUserIdRef.current = userId;
      setCurrencyOverride(null);
    }
  }, [userId]);

  useEffect(() => {
    let active = true;
    fetchDebtsBundle().then(({ debts: loaded, debtCategoryId: catId, error: loadError }) => {
      if (!active) return;
      setAnchorNowMs(Date.now());
      setDebts(loaded);
      setDebtCategoryId(catId);
      setError(loadError);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setError("");
    const { debts: loaded, debtCategoryId: catId, error: loadError } =
      await fetchDebtsBundle();
    setAnchorNowMs(Date.now());
    setDebts(loaded);
    setDebtCategoryId(catId);
    setError(loadError);
    setLoading(false);
  }, []);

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
    const paymentCurrency = resolveDebtCurrency(debt);
    const currentPaid = Number(debt.paid_amount) || 0;
    const totalAmount = Number(debt.total_amount) || 0;
    const safeAmount = roundMoney(amount, paymentCurrency);
    const newPaidAmount = Math.min(totalAmount, roundMoney(currentPaid + safeAmount, paymentCurrency));

    const res = await apiRequest<Debt>(`/api/debts/${debt.id}`, {
      method: "PATCH",
      body: JSON.stringify({ paidAmount: newPaidAmount })
    });

    if (!res.ok || !res.data) {
      return { ok: false, error: res.error ?? "No se pudo registrar el abono" };
    }

    let expenseWarning = false;
    if (options.recordAsExpense) {
      const txRes = await apiRequest("/api/transactions", {
        method: "POST",
        body: JSON.stringify({
          type: "gasto",
          amount: safeAmount,
          currency: paymentCurrency,
          description: `Abono deuda: ${debt.creditor}`,
          categoryId: debt.category_id ?? debtCategoryId
        })
      });
      expenseWarning = !txRes.ok;
    }

    setAnchorNowMs(Date.now());
    setDebts((prev) => prev.map((item) => (item.id === debt.id ? res.data! : item)));
    showToast(
      options.recordAsExpense
        ? expenseWarning
          ? "Abono guardado, pero falló registrar el gasto en Movimientos."
          : "Abono registrado y reflejado en Movimientos."
        : "Abono registrado."
    );
    return { ok: true };
  }

  const currencyDebts = useMemo(
    () => debts.filter((debt) => resolveDebtCurrency(debt) === currency),
    [debts, currency]
  );

  const visibleDebts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = currencyDebts.filter((debt) => {
      if (statusFilter === "pagada" && debt.status !== "pagada") return false;
      if (statusFilter === "pendiente" && debt.status === "pagada") return false;
      if (q) {
        const matchesCreditor = debt.creditor.toLowerCase().includes(q);
        const matchesNotes = (debt.notes ?? "").toLowerCase().includes(q);
        const matchesCategory = (debt.category_name ?? "").toLowerCase().includes(q);
        if (!matchesCreditor && !matchesNotes && !matchesCategory) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      const pendingA = Math.max(
        (Number(a.total_amount) || 0) - (Number(a.paid_amount) || 0),
        0
      );
      const pendingB = Math.max(
        (Number(b.total_amount) || 0) - (Number(b.paid_amount) || 0),
        0
      );

      if (sortBy === "snowball") return pendingA - pendingB;
      if (sortBy === "highest_balance") return pendingB - pendingA;

      const dateA = a.due_date ? new Date(a.due_date).getTime() : Number.MAX_SAFE_INTEGER;
      const dateB = b.due_date ? new Date(b.due_date).getTime() : Number.MAX_SAFE_INTEGER;
      return dateA - dateB;
    });
  }, [currencyDebts, statusFilter, search, sortBy]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Deudas</h1>
          <p className="text-sm text-slate-500">
            Haz seguimiento a tus saldos, abonos y fechas de vencimiento.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5"
            role="group"
            aria-label="Filtrar deudas por moneda"
          >
            {(["COP", "USD"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setCurrencyOverride(code)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  currency === code
                    ? "bg-teal-700 text-white"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualizar
          </button>
        </div>
      </div>

      <DebtFilters
        debts={currencyDebts}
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
        defaultCurrency={currency}
        onCreated={(created) => {
          setAnchorNowMs(Date.now());
          setDebts((prev) => [created, ...prev]);
          setCurrencyOverride(resolveDebtCurrency(created));
          showToast("Deuda registrada.");
        }}
      />

      {toast && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
        >
          {toast}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="rounded-md border border-red-300 bg-white px-2.5 py-1 font-semibold text-red-700 hover:bg-red-100"
          >
            Reintentar
          </button>
        </div>
      )}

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
          currency={resolveDebtCurrency(editingDebt)}
          onClose={() => setEditingDebt(null)}
          onSaved={(updated) => {
            setAnchorNowMs(Date.now());
            setDebts((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
            setCurrencyOverride(resolveDebtCurrency(updated));
            showToast("Deuda actualizada.");
          }}
        />
      )}
    </div>
  );
}