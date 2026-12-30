import { useMemo, useState, type FormEvent } from "react";
import { X, ShieldCheck, Loader2, Landmark } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import { formatMoney } from "../../../lib/formatMoney";
import type { Debt } from "../../debts/types";
import type { CurrencyCode } from "../../transactions/types";

export type SimulatorPeriodLabel = "Todo el historial" | "Este mes" | "Últimos 30 días";

interface CreditSimulatorModalProps {
  monthlyIncome: number;
  monthlyExpenses: number;
  recurringFixedExpenses?: number;
  totalPendingDebt?: number;
  periodLabel?: SimulatorPeriodLabel;
  currency?: CurrencyCode;
  onClose: () => void;
  onDebtCreated?: (debt: Debt) => void;
}

type RateMode = "ea" | "mv";
type LifeInsuranceMode = "decreasing" | "initial";

export function CreditSimulatorModal({
  monthlyIncome,
  monthlyExpenses,
  recurringFixedExpenses = 0,
  totalPendingDebt = 0,
  periodLabel = "Todo el historial",
  currency = "COP",
  onClose,
  onDebtCreated
}: CreditSimulatorModalProps) {
  const defaultPrincipal = currency === "COP" ? "10000000" : "5000";
  const defaultStep = currency === "COP" ? "1000" : "50";

  const [creditor, setCreditor] = useState("Crédito proyectado");
  const [principal, setPrincipal] = useState(defaultPrincipal);
  const [months, setMonths] = useState("24");
  const [rateMode, setRateMode] = useState<RateMode>("ea");
  const [rateInput, setRateInput] = useState("22");

  const [includeLifeInsurance, setIncludeLifeInsurance] = useState(true);
  const [lifeInsuranceMode, setLifeInsuranceMode] = useState<LifeInsuranceMode>("decreasing");
  const [lifeInsurancePctMonthly, setLifeInsurancePctMonthly] = useState("0.08");
  const [unemploymentInsuranceMonthly, setUnemploymentInsuranceMonthly] = useState("0");
  const [propertyInsuranceMonthly, setPropertyInsuranceMonthly] = useState("0");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  const effectiveExpenses = monthlyExpenses + Math.max(recurringFixedExpenses, 0);

  const calc = useMemo(() => {
    const p = Math.max(Number(principal) || 0, 0);
    const n = Math.max(Math.round(Number(months) || 1), 1);
    const rPct = Math.max(Number(rateInput) || 0, 0);

    const monthlyRate =
      rateMode === "ea" ? Math.pow(1 + rPct / 100, 1 / 12) - 1 : rPct / 100;

    const baseInstallment =
      monthlyRate > 0
        ? (p * (monthlyRate * Math.pow(1 + monthlyRate, n))) /
          (Math.pow(1 + monthlyRate, n) - 1)
        : p / n;

    const lifeRate = Math.max(Number(lifeInsurancePctMonthly) || 0, 0) / 100;
    let totalLifeInsurance = 0;

    if (includeLifeInsurance && p > 0 && lifeRate > 0) {
      if (lifeInsuranceMode === "initial") {
        totalLifeInsurance = p * lifeRate * n;
      } else {
        let balance = p;
        for (let i = 0; i < n; i += 1) {
          totalLifeInsurance += balance * lifeRate;
          const interest = balance * monthlyRate;
          const principalPaid = Math.min(balance, Math.max(baseInstallment - interest, 0));
          balance = Math.max(balance - principalPaid, 0);
        }
      }
    }

    const lifeMonthly = totalLifeInsurance / n;
    const unempMonthly = Math.max(Number(unemploymentInsuranceMonthly) || 0, 0);
    const propMonthly = Math.max(Number(propertyInsuranceMonthly) || 0, 0);

    const insuranceMonthly = lifeMonthly + unempMonthly + propMonthly;
    const totalMonthlyInstallment = baseInstallment + insuranceMonthly;
    const totalInterest = Math.max(baseInstallment * n - p, 0);
    const totalInsurance = totalLifeInsurance + (unempMonthly + propMonthly) * n;
    const grandTotal = p + totalInterest + totalInsurance;

    const currentBalance = monthlyIncome - effectiveExpenses;
    const incomeSharePct =
      monthlyIncome > 0 ? (totalMonthlyInstallment / monthlyIncome) * 100 : 0;

    return {
      p,
      n,
      monthlyRatePct: monthlyRate * 100,
      baseInstallment,
      insuranceMonthly,
      totalMonthlyInstallment,
      totalInterest,
      totalInsurance,
      grandTotal,
      currentBalance,
      remainingAfterCredit: currentBalance - totalMonthlyInstallment,
      incomeSharePct
    };
  }, [
    principal,
    months,
    rateMode,
    rateInput,
    includeLifeInsurance,
    lifeInsuranceMode,
    lifeInsurancePctMonthly,
    unemploymentInsuranceMonthly,
    propertyInsuranceMonthly,
    monthlyIncome,
    effectiveExpenses
  ]);

  function handlePrefillPendingDebt() {
    if (totalPendingDebt <= 0) return;
    const nextValue =
      currency === "COP"
        ? String(Math.round(totalPendingDebt))
        : String(Number(totalPendingDebt.toFixed(2)));
    setPrincipal(nextValue);
    setCreditor("Refinanciación deuda actual");
  }

  async function handleSaveAsDebt(e: FormEvent) {
    e.preventDefault();
    if (calc.p <= 0) return;

    setSaving(true);
    setFeedback("");
    const totalAmount =
      currency === "COP" ? Math.round(calc.grandTotal) : Number(calc.grandTotal.toFixed(2));
    const res = await apiRequest<Debt>("/api/debts", {
      method: "POST",
      body: JSON.stringify({
        creditor: creditor.trim() || "Crédito simulado",
        totalAmount,
        paidAmount: 0,
        notes: `Simulado ${calc.n}m · Cuota aprox ${formatMoney(calc.totalMonthlyInstallment, currency)} ${currency}`
      })
    });
    setSaving(false);

    if (!res.ok || !res.data) {
      setFeedback(res.error ?? "No se pudo guardar como deuda.");
      return;
    }

    onDebtCreated?.(res.data);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Simulador de crédito futuro</h3>
            <p className="text-xs text-slate-500">
              Conectado a tu flujo real en {currency} · Período: {periodLabel} · Sin conversión TRM.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-4">
          <div>
            <span className="block text-[11px] text-slate-500">Ingreso neto</span>
            <strong className="text-xs font-bold tabular-nums text-emerald-700">
              {formatMoney(monthlyIncome, currency)}
            </strong>
          </div>
          <div>
            <span className="block text-[11px] text-slate-500">Gastos base</span>
            <strong className="text-xs font-bold tabular-nums text-slate-800">
              {formatMoney(monthlyExpenses, currency)}
            </strong>
          </div>
          <div>
            <span className="block text-[11px] text-slate-500">Fijos recurrentes</span>
            <strong className="text-xs font-bold tabular-nums text-amber-800">
              {formatMoney(recurringFixedExpenses, currency)}
            </strong>
          </div>
          <div>
            <span className="block text-[11px] text-slate-500">Deuda ({currency})</span>
            <strong className="text-xs font-bold tabular-nums text-rose-700">
              {formatMoney(totalPendingDebt, currency)}
            </strong>
          </div>
        </div>

        <form onSubmit={(e) => void handleSaveAsDebt(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-slate-600">
              Nombre / entidad
              <input
                type="text"
                value={creditor}
                onChange={(e) => setCreditor(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </label>

            <div>
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-600">
                <span>Monto a solicitar ({currency})</span>
                {totalPendingDebt > 0 && (
                  <button
                    type="button"
                    onClick={handlePrefillPendingDebt}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline"
                  >
                    <Landmark className="h-3 w-3" />
                    Usar deuda
                  </button>
                )}
              </div>
              <input
                type="number"
                min={1}
                step={defaultStep}
                required
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <label className="text-xs font-medium text-slate-600">
              Plazo (meses)
              <input
                type="number"
                min={1}
                max={360}
                required
                value={months}
                onChange={(e) => setMonths(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </label>

            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Tasa de interés (%)</span>
                <select
                  value={rateMode}
                  onChange={(e) => setRateMode(e.target.value as RateMode)}
                  className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-700"
                >
                  <option value="ea">Efectiva Anual (E.A.)</option>
                  <option value="mv">Mes Vencido (M.V.)</option>
                </select>
              </div>
              <input
                type="number"
                min={0}
                max={200}
                step="0.01"
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <ShieldCheck className="h-4 w-4 text-teal-700" />
                Seguros opcionales (si conoces los datos)
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={includeLifeInsurance}
                    onChange={(e) => setIncludeLifeInsurance(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700"
                  />
                  Seguro de vida / deudor
                </label>
                {includeLifeInsurance && (
                  <select
                    aria-label="Base de cálculo seguro de vida"
                    value={lifeInsuranceMode}
                    onChange={(e) => setLifeInsuranceMode(e.target.value as LifeInsuranceMode)}
                    className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700"
                  >
                    <option value="decreasing">Saldo decreciente</option>
                    <option value="initial">Capital inicial</option>
                  </select>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="text-xs text-slate-600">
                Vida (% mens. saldo)
                <input
                  type="number"
                  min={0}
                  max={5}
                  step="0.01"
                  disabled={!includeLifeInsurance}
                  value={lifeInsurancePctMonthly}
                  onChange={(e) => setLifeInsurancePctMonthly(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums disabled:opacity-50"
                />
              </label>

              <label className="text-xs text-slate-600">
                Desempleo ({currency}/mes)
                <input
                  type="number"
                  min={0}
                  step={defaultStep}
                  value={unemploymentInsuranceMonthly}
                  onChange={(e) => setUnemploymentInsuranceMonthly(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                />
              </label>

              <label className="text-xs text-slate-600">
                Hogar/bien ({currency}/mes)
                <input
                  type="number"
                  min={0}
                  step={defaultStep}
                  value={propertyInsuranceMonthly}
                  onChange={(e) => setPropertyInsuranceMonthly(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                />
              </label>
            </div>

            <p className="text-[11px] text-slate-500">
              {lifeInsuranceMode === "decreasing"
                ? "Seguro de vida calculado mes a mes sobre el saldo decreciente (promedio mensual en la cuota)."
                : "Seguro de vida estimado como porcentaje mensual sobre el capital inicial."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-teal-100 bg-teal-50/50 p-3.5 sm:grid-cols-4">
            <div>
              <span className="block text-[11px] text-slate-500">Cuota prom. / mes</span>
              <strong className="text-sm font-bold tabular-nums text-teal-900">
                {formatMoney(calc.totalMonthlyInstallment, currency)}
              </strong>
              <span className="block text-[10px] tabular-nums text-slate-500">
                Base {formatMoney(calc.baseInstallment, currency)} + seg.{" "}
                {formatMoney(calc.insuranceMonthly, currency)}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500">Intereses totales</span>
              <strong className="text-sm font-bold tabular-nums text-slate-800">
                {formatMoney(calc.totalInterest, currency)}
              </strong>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500">Seguros totales</span>
              <strong className="text-sm font-bold tabular-nums text-slate-800">
                {formatMoney(calc.totalInsurance, currency)}
              </strong>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500">Costo total</span>
              <strong className="text-sm font-bold tabular-nums text-slate-900">
                {formatMoney(calc.grandTotal, currency)}
              </strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Tasa efectiva mensual estimada:{" "}
              <strong className="tabular-nums">{calc.monthlyRatePct.toFixed(2)}%</strong> · Carga
              sobre ingreso:{" "}
              <strong
                className={`tabular-nums ${
                  calc.incomeSharePct > 35 ? "text-rose-700" : "text-emerald-700"
                }`}
              >
                {calc.incomeSharePct.toFixed(1)}%
              </strong>
            </span>
            <span>
              Balance tras cuota ({periodLabel.toLowerCase()}):{" "}
              <strong
                className={`tabular-nums ${
                  calc.remainingAfterCredit >= 0 ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {formatMoney(calc.remainingAfterCredit, currency)}
              </strong>
            </span>
          </div>

          {feedback && <p className="text-xs text-rose-600">{feedback}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Guardar como deuda
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}