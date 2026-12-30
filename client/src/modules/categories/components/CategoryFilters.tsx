import { Search } from "lucide-react";
import type { Category, CategoryFilterType } from "../types";

interface CategoryFiltersProps {
  categories: Category[];
  filterType: CategoryFilterType;
  onChangeType: (value: CategoryFilterType) => void;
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

export function CategoryFilters({
  categories,
  filterType,
  onChangeType,
  search,
  onChangeSearch,
  currency = "COP"
}: CategoryFiltersProps) {
  const expenseItems = categories.filter((c) => c.type === "gasto");
  const incomeItems = categories.filter((c) => c.type === "ingreso");
  const debtItems = categories.filter((c) => c.type === "deuda");

  const expenseWithLimitCount = expenseItems.filter(
    (c) => Number(c.monthly_limit) > 0
  ).length;

  const expenseLimitTotal = expenseItems.reduce(
    (sum, c) => sum + (Number(c.monthly_limit) || 0),
    0
  );

  const tabs: { value: CategoryFilterType; label: string }[] = [
    { value: "todas", label: "Todas" },
    { value: "gasto", label: "Gastos" },
    { value: "ingreso", label: "Ingresos" },
    { value: "deuda", label: "Deudas" }
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => onChangeType(tab.value)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                filterType === tab.value
                  ? "bg-teal-700 text-white"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Buscar categoría..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onChangeType("gasto")}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Categorías de Gastos</span>
            <span className="rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
              Gasto
            </span>
          </div>
          <p className="mt-2 text-xl font-semibold tabular-nums text-slate-900">
            {expenseItems.length}{" "}
            {expenseItems.length === 1 ? "categoría" : "categorías"}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            Límite total: {formatMoney(expenseLimitTotal, currency)} ·{" "}
            {expenseWithLimitCount} con límite
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChangeType("ingreso")}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Categorías de Ingresos</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
              Ingreso
            </span>
          </div>
          <p className="mt-2 text-xl font-semibold tabular-nums text-slate-900">
            {incomeItems.length}{" "}
            {incomeItems.length === 1 ? "categoría" : "categorías"}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Entradas, nómina y extras
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChangeType("deuda")}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Categorías de Deudas</span>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-700">
              Deuda
            </span>
          </div>
          <p className="mt-2 text-xl font-semibold tabular-nums text-slate-900">
            {debtItems.length} {debtItems.length === 1 ? "categoría" : "categorías"}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Bancos, tarjetas y préstamos
          </p>
        </button>
      </div>
    </div>
  );
}