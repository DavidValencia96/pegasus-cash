import { Wallet } from "lucide-react";
import { formatMoney } from "../../../lib/formatMoney";
import type {
  CurrencyCode,
  DateRangeFilter,
  PeriodFilter,
  TransactionFilterType
} from "../types";

interface TransactionFiltersProps {
  typeFilter: TransactionFilterType;
  onChangeType: (value: TransactionFilterType) => void;
  period: PeriodFilter;
  onChangePeriod: (value: PeriodFilter) => void;
  dateRange: DateRangeFilter;
  onChangeDateRange: (range: DateRangeFilter) => void;
  incomeTotal: number;
  expenseTotal: number;
  currency?: CurrencyCode;
  onGoToDebts?: () => void;
}

export function TransactionFilters({
  typeFilter,
  onChangeType,
  period,
  onChangePeriod,
  dateRange,
  onChangeDateRange,
  incomeTotal,
  expenseTotal,
  currency = "COP",
  onGoToDebts
}: TransactionFiltersProps) {
  const net = incomeTotal - expenseTotal;

  const options: { value: TransactionFilterType; label: string }[] = [
    { value: "todos", label: "Todos" },
    { value: "ingreso", label: "Ingresos" },
    { value: "gasto", label: "Gastos" }
  ];

  const quickChips: { label: string; active: boolean; onClick: () => void }[] = [
    {
      label: "Este mes",
      active: period === "this_month",
      onClick: () => onChangePeriod("this_month")
    },
    {
      label: "Últimos 30 días",
      active: period === "30d",
      onClick: () => onChangePeriod("30d")
    },
    {
      label: "Rango fechas",
      active: period === "custom",
      onClick: () => onChangePeriod("custom")
    }
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChangeType(opt.value)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                typeFilter === opt.value
                  ? "bg-teal-700 text-white"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <select
          value={period}
          onChange={(e) => onChangePeriod(e.target.value as PeriodFilter)}
          aria-label="Período"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
        >
          <option value="this_month">Este mes</option>
          <option value="30d">Últimos 30 días</option>
          <option value="custom">Rango personalizado</option>
          <option value="all">Todo</option>
        </select>

        {period === "custom" && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
            <label className="flex items-center gap-1.5 text-xs text-slate-500">
              <span>Desde</span>
              <input
                type="date"
                value={dateRange.from}
                max={dateRange.to || undefined}
                onChange={(e) => onChangeDateRange({ ...dateRange, from: e.target.value })}
                className="rounded border border-slate-200 px-2 py-1 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-1.5 text-xs text-slate-500">
              <span>Hasta</span>
              <input
                type="date"
                value={dateRange.to}
                min={dateRange.from || undefined}
                onChange={(e) => onChangeDateRange({ ...dateRange, to: e.target.value })}
                className="rounded border border-slate-200 px-2 py-1 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
              />
            </label>

            {(dateRange.from || dateRange.to) && (
              <button
                type="button"
                onClick={() => onChangeDateRange({ from: "", to: "" })}
                className="rounded px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                Limpiar
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {quickChips.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={chip.onClick}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
              chip.active
                ? "border-teal-700 bg-teal-50 text-teal-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {chip.label}
          </button>
        ))}

        {onGoToDebts && (
          <button
            type="button"
            onClick={onGoToDebts}
            className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50/70 px-2.5 py-1 text-[11px] font-medium text-amber-900 transition hover:bg-amber-100"
          >
            <Wallet className="h-3 w-3" />
            Ver Deudas
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Ingresos del filtro ({currency})</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
              Ingresos
            </span>
          </div>
          <p className="mt-2 text-xl font-semibold tabular-nums text-slate-900">
            +{formatMoney(incomeTotal, currency)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Gastos del filtro ({currency})</span>
            <span className="rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
              Gastos
            </span>
          </div>
          <p className="mt-2 text-xl font-semibold tabular-nums text-slate-900">
            -{formatMoney(expenseTotal, currency)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Neto del período ({currency})</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
              Balance
            </span>
          </div>
          <p
            className={`mt-2 text-xl font-semibold tabular-nums ${
              net >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {net >= 0 ? "+" : "-"}
            {formatMoney(Math.abs(net), currency)}
          </p>
        </div>
      </div>
    </div>
  );
}