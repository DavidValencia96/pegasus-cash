import { useMemo, useState, type FormEvent } from "react";
import { X, ShieldCheck, Loader2 } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import { formatMoney } from "../../../lib/formatMoney";
import type { Debt } from "../../debts/types";
import type { CurrencyCode } from "../../transactions/types";

interface CreditSimulatorModalProps {
  monthlyIncome: number;
  monthlyExpenses: number;
  currency?: CurrencyCode;
  onClose: () => void;
  onDebtCreated?: (debt: Debt) => void;
}

type RateMode = "ea" | "mv";

export function CreditSimulatorModal({
  monthlyIncome,
  monthlyExpenses,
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
  const [lifeInsurancePctMonthly, setLifeInsurancePctMonthly] = useState("0.08");
  const [unemploymentInsuranceMonthly, setUnemploymentInsuranceMonthly] = useState("0");
  const [propertyInsuranceMonthly, setPropertyInsuranceMonthly] = useState("0");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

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

    const lifeMonthly = includeLifeInsurance
      ? p * ((Number(lifeInsurancePctMonthly) || 0) / 100)
      : 0;
    const unempMonthly = Math.max(Number(unemploymentInsuranceMonthly) || 0, 0);
    const propMonthly = Math.max(Number(propertyInsuranceMonthly) || 0, 0);

    const insuranceMonthly = lifeMonthly + unempMonthly + propMonthly;
    const totalMonthlyInstallment = baseInstallment + insuranceMonthly;
    const totalInterest = Math.max(baseInstallment * n - p, 0);
    const totalInsurance = insuranceMonthly * n;
    const grandTotal = p + totalInterest + totalInsurance;

    const currentBalance = monthlyIncome - monthlyExpenses;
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
    lifeInsurancePctMonthly,
    unemploymentInsuranceMonthly,
    propertyInsuranceMonthly,
    monthlyIncome,
    monthlyExpenses
  ]);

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
              Calcula cuota, intereses, seguros opcionales y el impacto en tu flujo mensual ({currency}).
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

            <label className="text-xs font-medium text-slate-600">
              Monto a solicitar ({currency})
              <input
                type="number"
                min={1}
                step={defaultStep}
                required
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </label>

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
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={includeLifeInsurance}
                  onChange={(e) => setIncludeLifeInsurance(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700"
                />
                Seguro de vida / deudor
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="text-xs text-slate-600">
                Vida (% mens. capital)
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
              Nota: el seguro de vida se estima como porcentaje mensual sobre el capital inicial
              (aproximación rápida, sin saldo decreciente).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-teal-100 bg-teal-50/50 p-3.5 sm:grid-cols-4">
            <div>
              <span className="block text-[11px] text-slate-500">Cuota total / mes</span>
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
              Balance tras cuota:{" "}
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