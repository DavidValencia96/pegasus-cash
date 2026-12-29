import { useState } from "react";
import { Trash2, PlusCircle, Check, X, Loader2 } from "lucide-react";
import type { Debt } from "../types";

interface DebtListProps {
  items: Debt[];
  onDelete: (id: string) => void;
  onAddPayment: (debt: Debt, amount: number) => Promise<{ ok: boolean; error?: string }>;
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

export function DebtList({ items, onDelete, onAddPayment }: DebtListProps) {
  const [payingId, setPayingId] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [saving, setSaving] = useState(false);

  if (items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        Aún no tienes deudas registradas.
      </div>
    );
  }

  function startPayment(id: string) {
    setPayingId(id);
    setPaymentAmount("");
    setPaymentError("");
  }

  async function confirmPayment(debt: Debt) {
    const amount = Number(paymentAmount);
    const total = Number(debt.total_amount);
    const paid = Number(debt.paid_amount);
    const pending = Math.max(total - paid, 0);

    if (!amount || amount <= 0) {
      setPaymentError("Ingresa un monto válido mayor a 0");
      return;
    }
    if (amount > pending) {
      setPaymentError(`El abono no puede superar $${pending.toLocaleString("es-CO")}`);
      return;
    }

    setSaving(true);
    setPaymentError("");
    const res = await onAddPayment(debt, amount);
    setSaving(false);

    if (!res.ok) {
      setPaymentError(res.error ?? "No se pudo registrar el abono");
      return;
    }

    setPayingId(null);
    setPaymentAmount("");
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {items.map((debt) => {
        const total = Number(debt.total_amount);
        const paid = Number(debt.paid_amount);
        const pending = Math.max(total - paid, 0);
        const progress = total > 0 ? Math.min((paid / total) * 100, 100) : 0;
        const isPaying = payingId === debt.id;

        return (
          <div key={debt.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-slate-900">{debt.creditor}</h3>
                {debt.due_date && (
                  <p className="text-xs text-slate-500">
                    Vence: {new Date(debt.due_date).toLocaleDateString("es-CO")}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${statusStyles[debt.status]}`}>
                  {statusLabels[debt.status]}
                </span>
                <button
                  onClick={() => onDelete(debt.id)}
                  title="Eliminar deuda"
                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    debt.status === "pagada" ? "bg-emerald-500" : "bg-teal-600"
                  }`}
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>Pagado: ${paid.toLocaleString("es-CO")}</span>
                <span>Resta: ${pending.toLocaleString("es-CO")}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-slate-100">
              <p className="text-xs text-slate-500">
                Total: <strong className="text-slate-800">${total.toLocaleString("es-CO")}</strong>
              </p>

              {debt.status !== "pagada" && !isPaying && (
                <button
                  onClick={() => startPayment(debt.id)}
                  className="text-xs font-medium text-teal-700 hover:text-teal-800 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-teal-50 transition"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  Abonar
                </button>
              )}
            </div>

            {isPaying && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max={pending}
                    step="0.01"
                    placeholder={`Máx $${pending.toLocaleString("es-CO")}`}
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    onClick={() => void confirmPayment(debt)}
                    disabled={saving}
                    title="Confirmar abono"
                    className="p-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded-lg transition disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={() => setPayingId(null)}
                    disabled={saving}
                    title="Cancelar"
                    className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg transition"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {paymentError && <p className="text-xs text-red-600">{paymentError}</p>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}