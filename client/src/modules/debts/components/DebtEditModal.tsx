import { useState, type FormEvent } from "react";
import { X, Loader2 } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import type { Debt } from "../types";

interface DebtEditModalProps {
  debt: Debt;
  currency?: "COP" | "USD";
  onClose: () => void;
  onSaved: (updated: Debt) => void;
}

function parseDecimal(raw: string): number {
  return Number(raw.trim().replace(",", "."));
}

export function DebtEditModal({
  debt,
  currency = "COP",
  onClose,
  onSaved
}: DebtEditModalProps) {
  const [creditor, setCreditor] = useState(debt.creditor);
  const [totalAmount, setTotalAmount] = useState(String(debt.total_amount));
  const [paidAmount, setPaidAmount] = useState(String(debt.paid_amount));
  const [dueDate, setDueDate] = useState(debt.due_date ? debt.due_date.slice(0, 10) : "");
  const [notes, setNotes] = useState(debt.notes ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const total = parseDecimal(totalAmount);
    const paid = parseDecimal(paidAmount);

    if (!Number.isFinite(total) || total <= 0) {
      setError("El monto total debe ser mayor a 0.");
      return;
    }
    if (!Number.isFinite(paid) || paid < 0 || paid > total) {
      setError("El monto abonado debe estar entre 0 y el monto total.");
      return;
    }

    setSaving(true);
    const res = await apiRequest<Debt>(`/api/debts/${debt.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        creditor: creditor.trim(),
        totalAmount: total,
        paidAmount: paid,
        dueDate: dueDate || null,
        notes: notes.trim() || null
      })
    });

    setSaving(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? "No se pudo actualizar la deuda.");
      return;
    }

    onSaved(res.data);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-lg">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Editar deuda</h3>
            <p className="text-xs text-slate-500">
              Ajusta acreedor, montos, vencimiento o notas.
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

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Acreedor</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={creditor}
              onChange={(e) => setCreditor(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Monto total ({currency})
              </label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Abonado ({currency})
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Fecha de vencimiento
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Nota</label>
              <input
                type="text"
                maxLength={255}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Opcional"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Guardar cambios
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}