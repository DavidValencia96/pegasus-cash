import { Search } from "lucide-react";
import type { Debt, DebtFilterStatus, DebtSortBy } from "../types";

interface DebtFiltersProps {
  debts: Debt[];
  anchorNowMs: number;
  statusFilter: DebtFilterStatus;
  onChangeStatus: (value: DebtFilterStatus) => void;
  sortBy: DebtSortBy;
  onChangeSortBy: (value: DebtSortBy) => void;
  search: string;
  onChangeSearch: (value: string) => void;
  currency?: "COP" | "USD";
}

function formatMoney(amount: number, currency: "COP" | "USD") {
  return new Intl.NumberFormat(currency === "COP" ? "es-CO" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "COP" ? 0 : 2
  }).format(amount);
}

function parseDueDateMs(raw: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw.trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    return new Date(year, month, day, 23, 59, 59, 999).getTime();
  }
  return new Date(raw).getTime();
}

export function DebtFilters({
  debts,
  anchorNowMs,
  statusFilter,
  onChangeStatus,
  sortBy,
  onChangeSortBy,
  search,
  onChangeSearch,
  currency = "COP"
}: DebtFiltersProps) {
  const { totalDebt, totalPaid, totalPending, overdueCount } = debts.reduce(
    (acc, d) => {
      const total = Number(d.total_amount) || 0;
      const paid = Number(d.paid_amount) || 0;
      const pending = Math.max(total - paid, 0);
      acc.totalDebt += total;
      acc.totalPaid += paid;
      acc.totalPending += pending;

      if (d.status !== "pagada" && d.due_date && anchorNowMs > 0) {
        const dueMs = parseDueDateMs(d.due_date);
        if (!Number.isNaN(dueMs) && dueMs < anchorNowMs) {
          acc.overdueCount += 1;
        }
      }
      return acc;
    },
    { totalDebt: 0, totalPaid: 0, totalPending: 0, overdueCount: 0 }
  );

  const paidPercent =
    totalDebt > 0 ? ((totalPaid / totalDebt) * 100).toFixed(1) : "0.0";

  const tabs: { value: DebtFilterStatus; label: string }[] = [
    { value: "todas", label: "Todas" },
    { value: "pendiente", label: "Pendientes" },
    { value: "pagada", label: "Pagadas" }
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            {tabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => onChangeStatus(tab.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  statusFilter === tab.value
                    ? "bg-teal-700 text-white"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => onChangeSortBy(e.target.value as DebtSortBy)}
            aria-label="Ordenar deudas"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
          >
            <option value="due_date">Orden: Vencimiento</option>
            <option value="snowball">Estrategia: Bola de nieve (menor saldo)</option>
            <option value="highest_balance">Mayor saldo primero</option>
          </select>
        </div>

        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Buscar deuda, nota o categoría..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onChangeStatus("todas")}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Deuda total ({currency})</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
              Total
            </span>
          </div>
          <p className="mt-2 text-xl font-semibold tabular-nums text-slate-900">
            {formatMoney(totalDebt, currency)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Total registrado en {currency}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChangeStatus("pagada")}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total abonado ({currency})</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
              Abonado
            </span>
          </div>
          <p className="mt-2 text-xl font-semibold tabular-nums text-slate-900">
            {formatMoney(totalPaid, currency)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {paidPercent}% pagado
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChangeStatus("pendiente")}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Saldo pendiente ({currency})</span>
            <span
              className={`rounded-full px-2 py-0.5 font-medium ${
                overdueCount > 0
                  ? "bg-rose-50 text-rose-700"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              {overdueCount > 0 ? `${overdueCount} vencida(s)` : "Pendiente"}
            </span>
          </div>
          <p className="mt-2 text-xl font-semibold tabular-nums text-slate-900">
            {formatMoney(totalPending, currency)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Restante por pagar</p>
        </button>
      </div>
    </div>
  );
}