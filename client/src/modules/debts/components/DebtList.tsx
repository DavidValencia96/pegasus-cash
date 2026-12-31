import { useMemo, useState } from "react";
import {
  Pencil,
  Trash2,
  PlusCircle,
  Check,
  X,
  Loader2,
  Clock,
  AlertTriangle,
  History
} from "lucide-react";
import type { Debt } from "../types";

interface DebtListProps {
  items: Debt[];
  anchorNowMs: number;
  currency?: "COP" | "USD";
  onEdit: (debt: Debt) => void;
  onDelete: (id: string) => void;
  onAddPayment: (
    debt: Debt,
    amount: number,
    options: { recordAsExpense: boolean }
  ) => Promise<{ ok: boolean; error?: string }>;
  onViewHistory: (debt: Debt) => void;
}

const statusStyles: Record<Debt["status"], string> = {
  pendiente: "bg-amber-50 text-amber-700 border-amber-200",
  parcial: "bg-blue-50 text-blue-700 border-blue-200",
  pagada: "bg-emerald-50 text-emerald-700 border-emerald-200"
};

const statusLabels: Record<Debt["status"], string> = {
  pendiente: "Pendiente",
  parcial: "Parcial",
  pagada: "Pagada"
};

function formatMoney(amount: number, currency: "COP" | "USD") {
  return new Intl.NumberFormat(currency === "COP" ? "es-CO" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "COP" ? 0 : 2
  }).format(amount);
}

function formatProgressLabel(progress: number): string {
  if (progress <= 0) return "0%";
  if (progress < 1) return "< 1%";
  return `${Math.round(progress)}%`;
}

function parseDueDateLocal(raw: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw.trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    return new Date(year, month, day, 23, 59, 59, 999);
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDueDateDisplay(raw: string, currency: "COP" | "USD"): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw.trim());
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleDateString(currency === "USD" ? "en-US" : "es-CO");
}

function roundAmount(value: number, currency: "COP" | "USD"): number {
  if (!Number.isFinite(value)) return 0;
  return currency === "USD" ? Math.round(value * 100) / 100 : Math.round(value);
}

function getDueBadge(debt: Debt, anchorNowMs: number) {
  if (debt.status === "pagada" || !debt.due_date || anchorNowMs <= 0) return null;
  const dueDate = parseDueDateLocal(debt.due_date);
  if (!dueDate) return null;

  const daysLeft = Math.ceil((dueDate.getTime() - anchorNowMs) / (1000 * 60 * 60 * 24));
  if (daysLeft < 0) {
    return {
      text: `Vencida hace ${Math.abs(daysLeft)}d`,
      className: "bg-rose-50 text-rose-700 border-rose-200"
    };
  }
  if (daysLeft <= 7) {
    return {
      text: daysLeft === 0 ? "Vence hoy" : `Vence en ${daysLeft}d`,
      className: "bg-amber-50 text-amber-700 border-amber-200"
    };
  }
  return null;
}

function DebtListContent({
  items,
  anchorNowMs,
  currency,
  onEdit,
  onDelete,
  onAddPayment,
  onViewHistory
}: Required<Pick<DebtListProps, "currency">> & DebtListProps) {
  const [payingId, setPayingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [recordAsExpense, setRecordAsExpense] = useState(true);
  const [monthlyTarget, setMonthlyTarget] = useState("");
  const [selectedSimDebtId, setSelectedSimDebtId] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [saving, setSaving] = useState(false);

  const activeDebts = useMemo(
    () => items.filter((debt) => debt.status !== "pagada"),
    [items]
  );

  const amountStep = currency === "USD" ? "0.01" : "1";
  const targetStep = currency === "USD" ? "10" : "1000";
  const targetPlaceholder = currency === "USD" ? "Ej. 150" : "Ej. 300000";
  const parsedTarget = Number(monthlyTarget.replace(",", "."));
  const targetNum = Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : 0;

  const simulatedDebt = useMemo(
    () => activeDebts.find((d) => d.id === selectedSimDebtId) ?? null,
    [activeDebts, selectedSimDebtId]
  );

  const simulatedPending = useMemo(() => {
    if (!simulatedDebt) return 0;
    const total = Number(simulatedDebt.total_amount) || 0;
    const paid = Number(simulatedDebt.paid_amount) || 0;
    return Math.max(roundAmount(total - paid, currency), 0);
  }, [simulatedDebt, currency]);

  const simulatedMonths =
    simulatedDebt && simulatedPending > 0 && targetNum > 0
      ? Math.ceil(simulatedPending / targetNum)
      : null;

  const simulatedTermMonths =
    simulatedDebt?.term_months && simulatedDebt.term_months > 0
      ? simulatedDebt.term_months
      : null;

  const simulatedExceedsTerm =
    simulatedMonths !== null &&
    simulatedTermMonths !== null &&
    simulatedMonths > simulatedTermMonths;

  const suggestedMonthlyForTerm =
    simulatedDebt && simulatedTermMonths !== null && simulatedPending > 0
      ? roundAmount(simulatedPending / simulatedTermMonths, currency)
      : null;

  function startPayment(id: string) {
    setConfirmDeleteId(null);
    setPayingId(id);
    setPaymentAmount("");
    setRecordAsExpense(true);
    setPaymentError("");
  }

  async function confirmPayment(debt: Debt) {
    const debtCurrency = debt.currency === "USD" ? "USD" : "COP";
    const rawAmount = Number(paymentAmount.replace(",", "."));
    const amount = roundAmount(rawAmount, debtCurrency);
    const total = Number(debt.total_amount) || 0;
    const paid = Number(debt.paid_amount) || 0;
    const pending = Math.max(roundAmount(total - paid, debtCurrency), 0);

    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentError("Ingresa un monto válido mayor a 0");
      return;
    }
    if (amount > pending) {
      setPaymentError(`El abono no puede superar ${formatMoney(pending, debtCurrency)}`);
      return;
    }

    setSaving(true);
    setPaymentError("");
    const res = await onAddPayment(debt, amount, { recordAsExpense });
    setSaving(false);

    if (!res.ok) {
      setPaymentError(res.error ?? "No se pudo registrar el abono");
      return;
    }

    setPayingId(null);
    setPaymentAmount("");
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <Clock className="h-3.5 w-3.5 text-teal-700" />
              Simulador rápido de cierre
            </span>

            <select
              aria-label="Seleccionar deuda para simular cierre"
              value={simulatedDebt ? simulatedDebt.id : ""}
              onChange={(e) => setSelectedSimDebtId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              <option value="">
                {activeDebts.length === 0
                  ? "Sin deudas activas"
                  : "Selecciona una deuda activa..."}
              </option>
              {activeDebts.map((debt) => {
                const pending = Math.max(
                  (Number(debt.total_amount) || 0) - (Number(debt.paid_amount) || 0),
                  0
                );
                return (
                  <option key={debt.id} value={debt.id}>
                    {debt.creditor} · Resta {formatMoney(pending, currency)}
                  </option>
                );
              })}
            </select>

            <span className="text-slate-600">
              {simulatedMonths !== null
                ? `Cierre estimado: ~${simulatedMonths} ${simulatedMonths === 1 ? "mes" : "meses"}`
                : targetNum > 0
                  ? `Abono: ${formatMoney(targetNum, currency)}/mes`
                  : "Elige deuda y monto"}
            </span>
          </div>

          <label className="flex items-center gap-2">
            <span>Abono mensual ({currency}):</span>
            <input
              type="number"
              min="1"
              step={targetStep}
              placeholder={targetPlaceholder}
              value={monthlyTarget}
              onChange={(e) => setMonthlyTarget(e.target.value)}
              className="w-32 rounded-lg border border-slate-200 px-2.5 py-1 text-xs tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </label>
        </div>

        {simulatedDebt && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2">
              {simulatedTermMonths !== null ? (
                <span className="text-slate-500">
                  Plazo pactado: <strong className="text-slate-700">{simulatedTermMonths} meses</strong>
                </span>
              ) : (
                <span className="text-slate-400">Sin plazo en meses configurado</span>
              )}

              {suggestedMonthlyForTerm !== null && suggestedMonthlyForTerm > 0 && (
                <span className="text-slate-500">
                  · Cuota para cumplir plazo:{" "}
                  <strong className="text-teal-700 tabular-nums">
                    {formatMoney(suggestedMonthlyForTerm, currency)}/mes
                  </strong>
                </span>
              )}

              {simulatedExceedsTerm && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                  <AlertTriangle className="h-3 w-3" />
                  Excede el plazo de {simulatedTermMonths}m
                </span>
              )}
            </div>

            {suggestedMonthlyForTerm !== null && suggestedMonthlyForTerm > 0 && (
              <button
                type="button"
                onClick={() => setMonthlyTarget(String(suggestedMonthlyForTerm))}
                className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 font-medium text-teal-800 transition hover:bg-teal-100"
              >
                Usar cuota sug.
              </button>
            )}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No hay deudas registradas en {currency} para este filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((debt) => {
            const total = Number(debt.total_amount) || 0;
            const paid = Number(debt.paid_amount) || 0;
            const debtCurrency = debt.currency === "USD" ? "USD" : "COP";
            const pending = Math.max(roundAmount(total - paid, debtCurrency), 0);
            const progress = total > 0 ? Math.min((paid / total) * 100, 100) : 0;
            const isPaying = payingId === debt.id;
            const isConfirmingDelete = confirmDeleteId === debt.id;
            const dueBadge = getDueBadge(debt, anchorNowMs);

            const isSimulatedCard = simulatedDebt?.id === debt.id;
            const estimatedMonths =
              isSimulatedCard && debt.status !== "pagada" && pending > 0 && targetNum > 0
                ? Math.ceil(pending / targetNum)
                : null;

            const cardTermMonths =
              debt.term_months && debt.term_months > 0 ? debt.term_months : null;
            const cardExceedsTerm =
              estimatedMonths !== null &&
              cardTermMonths !== null &&
              estimatedMonths > cardTermMonths;

            return (
              <div
                key={debt.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border bg-white p-4 transition ${
                  isSimulatedCard ? "border-teal-300 ring-1 ring-teal-600/15" : "border-slate-200"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate font-semibold text-slate-900">
                          {debt.creditor}
                        </h3>
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {debtCurrency}
                        </span>
                        {dueBadge && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${dueBadge.className}`}
                          >
                            {dueBadge.text}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {debt.due_date && (
                          <span>Vence: {formatDueDateDisplay(debt.due_date, debtCurrency)}</span>
                        )}
                        {cardTermMonths ? (
                          <span>· Plazo: {cardTermMonths} meses</span>
                        ) : null}
                      </div>
                      {debt.notes && (
                        <p className="mt-1 line-clamp-1 text-xs text-slate-400">
                          {debt.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-xs font-medium ${statusStyles[debt.status]}`}
                      >
                        {statusLabels[debt.status]}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEdit(debt)}
                        title="Editar deuda"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPayingId(null);
                          setConfirmDeleteId((prev) => (prev === debt.id ? null : debt.id));
                        }}
                        title="Eliminar deuda"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Abonado: {formatProgressLabel(progress)}</span>
                      {estimatedMonths !== null && (
                        <span
                          className={`font-medium tabular-nums ${
                            cardExceedsTerm ? "text-amber-700" : "text-teal-700"
                          }`}
                        >
                          ~{estimatedMonths} {estimatedMonths === 1 ? "mes" : "meses"}
                          {cardExceedsTerm ? ` (plazo ${cardTermMonths}m)` : ""}
                        </span>
                      )}
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${
                          debt.status === "pagada" ? "bg-emerald-500" : "bg-teal-600"
                        }`}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1 text-xs tabular-nums">
                      <div>
                        <span className="block text-slate-400">Pagado</span>
                        <strong className="font-semibold text-slate-800">
                          {formatMoney(paid, debtCurrency)}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-slate-400">Resta</span>
                        <strong className="font-semibold text-slate-800">
                          {formatMoney(pending, debtCurrency)}
                        </strong>
                      </div>
                      <div className="text-right">
                        <span className="block text-slate-400">Total</span>
                        <strong className="font-semibold text-slate-900">
                          {formatMoney(total, debtCurrency)}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex min-h-[34px] items-center justify-between border-t border-slate-100 pt-2.5">
                  {isConfirmingDelete ? (
                    <div className="flex w-full items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-rose-700">¿Eliminar deuda?</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDelete(debt.id);
                          }}
                          className="rounded-md bg-rose-600 px-2.5 py-1 font-medium text-white hover:bg-rose-700"
                        >
                          Eliminar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-slate-600 hover:bg-slate-50"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {debt.status !== "pagada" && !isPaying && (
                        <button
                          type="button"
                          onClick={() => startPayment(debt.id)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-teal-700 transition hover:bg-teal-50 hover:text-teal-800"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          Abonar
                        </button>
                      )}

                      {!isPaying && (
                        <div className="ml-auto flex items-center gap-1.5">
                          {(paid > 0 || debt.status === "pagada") && (
                            <button
                              type="button"
                              onClick={() => onViewHistory(debt)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                            >
                              <History className="h-3.5 w-3.5" />
                              Histórico
                            </button>
                          )}
                          {debt.status === "pagada" && (
                            <span className="text-xs font-medium text-emerald-700">
                              Liquidada
                            </span>
                          )}
                        </div>
                      )}

                      {isPaying && (
                        <div className="w-full space-y-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={amountStep}
                              max={pending}
                              step={amountStep}
                              placeholder={`Máx ${formatMoney(pending, debtCurrency)}`}
                              value={paymentAmount}
                              onChange={(e) => setPaymentAmount(e.target.value)}
                              className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                            />
                            <button
                              type="button"
                              onClick={() => void confirmPayment(debt)}
                              disabled={saving}
                              title="Confirmar abono"
                              className="rounded-lg bg-teal-700 p-1.5 text-white transition hover:bg-teal-800 disabled:opacity-60"
                            >
                              {saving ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPayingId(null)}
                              disabled={saving}
                              title="Cancelar"
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                            <input
                              type="checkbox"
                              checked={recordAsExpense}
                              onChange={(e) => setRecordAsExpense(e.target.checked)}
                              className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                            />
                            Registrar también como gasto en Movimientos ({debtCurrency})
                          </label>

                          {paymentError && <p className="text-xs text-red-600">{paymentError}</p>}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function DebtList({ currency = "COP", ...props }: DebtListProps) {
  return <DebtListContent key={currency} currency={currency} {...props} />;
}