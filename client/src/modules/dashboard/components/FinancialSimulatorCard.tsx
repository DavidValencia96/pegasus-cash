import { useState } from "react";
import { Calculator, SlidersHorizontal } from "lucide-react";
import { formatMoney } from "../../../lib/formatMoney";
import type { CurrencyCode } from "../../transactions/types";
import type { SimulatorPeriodLabel } from "./CreditSimulatorModal";

interface FinancialSimulatorCardProps {
  monthlyIncome: number;
  monthlyExpenses: number;
  recurringFixedExpenses?: number;
  totalPendingDebt: number;
  periodLabel?: SimulatorPeriodLabel;
  currency?: CurrencyCode;
  onOpenCreditModal: () => void;
}

function SimulatorInputs({
  currency,
  monthlyIncome,
  monthlyExpenses,
  recurringFixedExpenses,
  totalPendingDebt,
  periodLabel,
  onOpenCreditModal
}: Required<FinancialSimulatorCardProps>) {
  const defaultExtraSavings = currency === "COP" ? 200000 : 200;
  const defaultExtraDebt = currency === "COP" ? 150000 : 150;
  const stepAmount = currency === "COP" ? 10000 : 50;

  const [expenseCutPct, setExpenseCutPct] = useState(10);
  const [extraSavings, setExtraSavings] = useState(defaultExtraSavings);
  const [extraDebtPayment, setExtraDebtPayment] = useState(defaultExtraDebt);

  const effectiveExpenses = monthlyExpenses + Math.max(recurringFixedExpenses, 0);
  const baseBalance = monthlyIncome - effectiveExpenses;
  const savedFromCut = effectiveExpenses * (expenseCutPct / 100);
  const projectedMonthlyBalance = baseBalance + savedFromCut - extraDebtPayment;
  const projectedYearlySavings = Math.max(projectedMonthlyBalance + extraSavings, 0) * 12;

  const estimatedDebtMonths =
    totalPendingDebt > 0 && extraDebtPayment > 0
      ? Math.ceil(totalPendingDebt / extraDebtPayment)
      : null;

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-semibold text-slate-800">Simulador financiero</h2>
          </div>
          <p className="text-xs text-slate-500">
            Base: {periodLabel} · {currency} · Fijos:{" "}
            <span className="font-medium text-slate-700">
              {formatMoney(recurringFixedExpenses, currency)}
            </span>{" "}
            · Deuda:
            <span className="font-medium text-slate-700">
              {formatMoney(totalPendingDebt, currency)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCreditModal}
          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 transition hover:bg-teal-100"
        >
          <Calculator className="h-3.5 w-3.5" />
          Simular crédito futuro
        </button>
      </div>

      <div className="space-y-3">
        <div>
          <div className="flex justify-between text-xs">
            <span className="text-slate-600">Recorte de gastos</span>
            <span className="font-semibold tabular-nums text-slate-900">
              {expenseCutPct}% ({formatMoney(savedFromCut, currency)})
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={50}
            step={5}
            value={expenseCutPct}
            onChange={(e) => setExpenseCutPct(Number(e.target.value))}
            className="mt-1 w-full accent-teal-700"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs text-slate-600">
            Ahorro extra mensual ({currency})
            <input
              type="number"
              min={0}
              step={stepAmount}
              value={extraSavings}
              onChange={(e) => setExtraSavings(Math.max(Number(e.target.value) || 0, 0))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </label>

          <label className="text-xs text-slate-600">
            Abono extra a deuda ({currency})
            <input
              type="number"
              min={0}
              step={stepAmount}
              value={extraDebtPayment}
              onChange={(e) => setExtraDebtPayment(Math.max(Number(e.target.value) || 0, 0))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 rounded-xl bg-slate-50 p-3 sm:grid-cols-3">
        <div>
          <span className="block text-[11px] text-slate-500">Balance proyectado</span>
          <strong
            className={`text-sm font-bold tabular-nums ${
              projectedMonthlyBalance >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {formatMoney(projectedMonthlyBalance, currency)}
          </strong>
        </div>
        <div>
          <span className="block text-[11px] text-slate-500">Ahorro estimado 12m</span>
          <strong className="text-sm font-bold tabular-nums text-teal-800">
            {formatMoney(projectedYearlySavings, currency)}
          </strong>
        </div>
        <div>
          <span className="block text-[11px] text-slate-500">Cierre deudas (extra)</span>
          <strong className="text-sm font-bold tabular-nums text-slate-900">
            {estimatedDebtMonths ? `~${estimatedDebtMonths} meses` : "Sin deuda / $0"}
          </strong>
        </div>
      </div>
    </div>
  );
}

export function FinancialSimulatorCard({
  monthlyIncome,
  monthlyExpenses,
  recurringFixedExpenses = 0,
  totalPendingDebt,
  periodLabel = "Todo el historial",
  currency = "COP",
  onOpenCreditModal
}: FinancialSimulatorCardProps) {
  return (
    <SimulatorInputs
      key={`${currency}-${periodLabel}`}
      currency={currency}
      monthlyIncome={monthlyIncome}
      monthlyExpenses={monthlyExpenses}
      recurringFixedExpenses={recurringFixedExpenses}
      totalPendingDebt={totalPendingDebt}
      periodLabel={periodLabel}
      onOpenCreditModal={onOpenCreditModal}
    />
  );
}