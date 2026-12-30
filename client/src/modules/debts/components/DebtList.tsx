import { useState } from "react";
import { Pencil, Trash2, PlusCircle, Check, X, Loader2, Clock } from "lucide-react";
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

function getDueBadge(debt: Debt, anchorNowMs: number) {
  if (debt.status === "pagada" || !debt.due_date || anchorNowMs <= 0) return null;
  const dueMs = new Date(debt.due_date).getTime();
  if (Number.isNaN(dueMs)) return null;

  const daysLeft = Math.ceil((dueMs - anchorNowMs) / (1000 * 60 * 60 * 24));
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

export function DebtList({
  items,
  anchorNowMs,
  currency = "COP",
  onEdit,
  onDelete,
  onAddPayment
}: DebtListProps) {
  const [payingId, setPayingId] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [recordAsExpense, setRecordAsExpense] = useState(true);
  const [monthlyTarget, setMonthlyTarget] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [saving, setSaving] = useState(false);

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        No hay deudas para mostrar en este filtro.
      </div>
    );
  }

  function startPayment(id: string) {
    setPayingId(id);
    setPaymentAmount("");
    setRecordAsExpense(true);
    setPaymentError("");
  }

  async function confirmPayment(debt: Debt) {
    const amount = Number(paymentAmount.replace(",", "."));
    const total = Number(debt.total_amount);
    const paid = Number(debt.paid_amount);
    const pending = Math.max(total - paid, 0);

    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentError("Ingresa un monto válido mayor a 0");
      return;
    }
    if (amount > pending) {
      setPaymentError(`El abono no puede superar ${formatMoney(pending, currency)}`);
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

  const targetNum = Number(monthlyTarget.replace(",", "."));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
          <Clock className="h-3.5 w-3.5 text-teal-700" />
          Simulador rápido de cierre
        </span>
        <label className="flex items-center gap-2">
          <span>Abono mensual objetivo ({currency}):</span>
          <input
            type="number"
            min="1"
            step="1000"
            placeholder="Ej. 300000"
            value={monthlyTarget}
            onChange={(e) => setMonthlyTarget(e.target.value)}
            className="w-32 rounded-lg border border-slate-200 px-2.5 py-1 text-xs tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((debt) => {
          const total = Number(debt.total_amount) || 0;
          const paid = Number(debt.paid_amount) || 0;
          const pending = Math.max(total - paid, 0);
          const progress = total > 0 ? Math.min((paid / total) * 100, 100) : 0;
          const isPaying = payingId === debt.id;
          const dueBadge = getDueBadge(debt, anchorNowMs);
          const estimatedMonths =
            debt.status !== "pagada" && pending > 0 && targetNum > 0
              ? Math.ceil(pending / targetNum)
              : null;

          return (
            <div
              key={debt.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="truncate font-semibold text-slate-900">{debt.creditor}</h3>
                      {dueBadge && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${dueBadge.className}`}
                        >
                          {dueBadge.text}
                        </span>
                      )}
                    </div>
                    {debt.due_date && (
                      <p className="text-xs text-slate-500">
                        Vence: {new Date(debt.due_date).toLocaleDateString("es-CO")}
                      </p>
                    )}
                    {debt.notes && (
                      <p className="mt-1 line-clamp-1 text-xs text-slate-400">{debt.notes}</p>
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
                      onClick={() => onDelete(debt.id)}
                      title="Eliminar deuda"
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Abonado: {Math.round(progress)}%</span>
                    {estimatedMonths !== null && (
                      <span className="font-medium text-teal-700 tabular-nums">
                        ~{estimatedMonths} {estimatedMonths === 1 ? "mes" : "meses"}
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
                        {formatMoney(paid, currency)}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-slate-400">Resta</span>
                      <strong className="font-semibold text-slate-800">
                        {formatMoney(pending, currency)}
                      </strong>
                    </div>
                    <div className="text-right">
                      <span className="block text-slate-400">Total</span>
                      <strong className="font-semibold text-slate-900">
                        {formatMoney(total, currency)}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-2.5">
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

                {isPaying && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        max={pending}
                        step="0.01"
                        placeholder={`Máx ${formatMoney(pending, currency)}`}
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
                      Registrar también como gasto en Movimientos
                    </label>

                    {paymentError && <p className="text-xs text-red-600">{paymentError}</p>}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}