import { useState, type FormEvent } from "react";
import { X, Loader2 } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import type { Debt, DebtCurrency } from "../types";

interface DebtEditModalProps {
  debt: Debt;
  currency?: DebtCurrency;
  onClose: () => void;
  onSaved: (updated: Debt) => void;
}

function parseDecimal(raw: string): number {
  return Number(raw.trim().replace(",", "."));
}

function normalizeNumericInput(raw: string | number): string {
  const num = Number(String(raw).trim().replace(",", "."));
  return Number.isFinite(num) ? String(num) : "0";
}

function toDateInputValue(raw: string | null): string {
  if (!raw) return "";
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(raw.trim());
  if (match) return match[1]!;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw.slice(0, 10);
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, "0");
  const d = String(parsed.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function DebtEditModal({
  debt,
  currency = "COP",
  onClose,
  onSaved
}: DebtEditModalProps) {
  const [debtCurrency, setDebtCurrency] = useState<DebtCurrency>(debt.currency ?? currency);
  const [creditor, setCreditor] = useState(debt.creditor);
  const [totalAmount, setTotalAmount] = useState(() => normalizeNumericInput(debt.total_amount));
  const [paidAmount, setPaidAmount] = useState(() => normalizeNumericInput(debt.paid_amount));
  const [dueDate, setDueDate] = useState(() => toDateInputValue(debt.due_date));
  const [termMonths, setTermMonths] = useState(() =>
    debt.term_months ? String(debt.term_months) : ""
  );
  const [notes, setNotes] = useState(debt.notes ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const amountStep = debtCurrency === "USD" ? "0.01" : "1";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const trimmedCreditor = creditor.trim();
    if (trimmedCreditor.length < 2) {
      setError("El acreedor debe tener al menos 2 caracteres.");
      return;
    }

    const total = parseDecimal(totalAmount);
    const paid = parseDecimal(paidAmount);
    const months = termMonths.trim() ? Number(termMonths) : null;

    if (!Number.isFinite(total) || total <= 0) {
      setError("El monto total debe ser mayor a 0.");
      return;
    }
    if (!Number.isFinite(paid) || paid < 0 || paid > total) {
      setError("El monto abonado debe estar entre 0 y el monto total.");
      return;
    }
    if (months !== null && (!Number.isInteger(months) || months < 1 || months > 600)) {
      setError("Los meses deben ser un número entero entre 1 y 600.");
      return;
    }

    setSaving(true);
    const res = await apiRequest<Debt>(`/api/debts/${debt.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        creditor: trimmedCreditor,
        currency: debtCurrency,
        totalAmount: total,
        paidAmount: paid,
        dueDate: dueDate || null,
        termMonths: months,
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Editar deuda"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-lg">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Editar deuda</h3>
            <p className="text-xs text-slate-500">
              Ajusta acreedor, moneda, montos, plazo, vencimiento o notas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Acreedor
              </label>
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

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Moneda
              </label>
              <select
                value={debtCurrency}
                onChange={(e) => setDebtCurrency(e.target.value as DebtCurrency)}
                aria-label="Moneda de la deuda"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="COP">COP</option>
                <option value="USD">USD</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Monto total ({debtCurrency})
              </label>
              <input
                type="number"
                required
                min={amountStep}
                step={amountStep}
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Abonado ({debtCurrency})
              </label>
              <input
                type="number"
                required
                min="0"
                step={amountStep}
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Plazo (meses)
              </label>
              <input
                type="number"
                min="1"
                max="600"
                step="1"
                value={termMonths}
                onChange={(e) => setTermMonths(e.target.value)}
                placeholder="Ej. 12"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-teal-600 focus:outline-none"
              />
            </div>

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
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Nota
              </label>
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