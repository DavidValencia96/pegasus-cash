import { useState, type FormEvent } from "react";
import { Plus, Loader2 } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import type { Debt } from "../types";

type CurrencyCode = "COP" | "USD";

interface DebtFormProps {
  defaultCurrency?: CurrencyCode;
  onCreated: (debt: Debt) => void;
}

function parseDecimal(raw: string): number {
  return Number(raw.trim().replace(",", "."));
}

export function DebtForm({ defaultCurrency = "COP", onCreated }: DebtFormProps) {
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [creditor, setCreditor] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [termMonths, setTermMonths] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const amountStep = currency === "USD" ? "0.01" : "1";
  const amountPlaceholder = currency === "USD" ? "1200.00" : "5000000";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const total = parseDecimal(totalAmount);
    const paid = paidAmount.trim() ? parseDecimal(paidAmount) : 0;
    const months = termMonths.trim() ? Number(termMonths) : null;

    if (!Number.isFinite(total) || total <= 0) {
      setError("Ingresa un monto total válido mayor a 0.");
      return;
    }
    if (!Number.isFinite(paid) || paid < 0 || paid > total) {
      setError("El abonado inicial debe estar entre 0 y el monto total.");
      return;
    }
    if (months !== null && (!Number.isInteger(months) || months < 1 || months > 600)) {
      setError("Los meses deben ser un número entero entre 1 y 600.");
      return;
    }

    setLoading(true);
    const res = await apiRequest<Debt>("/api/debts", {
      method: "POST",
      body: JSON.stringify({
        creditor: creditor.trim(),
        currency,
        totalAmount: total,
        paidAmount: paid,
        dueDate: dueDate || null,
        termMonths: months,
        notes: notes.trim() || null
      })
    });

    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? "No se pudo registrar la deuda");
      return;
    }

    onCreated(res.data);
    setCreditor("");
    setTotalAmount("");
    setPaidAmount("");
    setDueDate("");
    setTermMonths("");
    setNotes("");
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">Nueva deuda</h2>
          <p className="text-xs text-slate-500">
            Registra una nueva obligación, crédito o préstamo.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <span>Moneda de registro</span>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            aria-label="Moneda de registro de la deuda"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          >
            <option value="COP">COP</option>
            <option value="USD">USD</option>
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-3">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Acreedor
          </label>
          <input
            type="text"
            required
            minLength={2}
            maxLength={100}
            placeholder="Ej. Tarjeta Banco"
            value={creditor}
            onChange={(e) => setCreditor(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="lg:col-span-3">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Monto total
          </label>
          <div className="flex items-center rounded-lg border border-slate-300 bg-white px-2.5 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/20">
            <span className="mr-1.5 text-xs font-medium text-slate-400">
              {currency}
            </span>
            <input
              type="number"
              required
              min={amountStep}
              step={amountStep}
              placeholder={amountPlaceholder}
              value={totalAmount}
              onChange={(e) => setTotalAmount(e.target.value)}
              className="w-full py-2 text-sm tabular-nums text-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Abonado (opcional)
          </label>
          <div className="flex items-center rounded-lg border border-slate-300 bg-white px-2.5 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/20">
            <span className="mr-1.5 text-xs font-medium text-slate-400">
              {currency}
            </span>
            <input
              type="number"
              min="0"
              step={amountStep}
              placeholder="0"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              className="w-full py-2 text-sm tabular-nums text-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Plazo (meses)
          </label>
          <input
            type="number"
            min="1"
            max="600"
            step="1"
            placeholder="Ej. 12"
            value={termMonths}
            onChange={(e) => setTermMonths(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm tabular-nums text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="lg:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Fecha de vencimiento
          </label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-9">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Nota
          </label>
          <input
            type="text"
            maxLength={255}
            placeholder="Opcional (ej. cuota mensual, tasa, referencia)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-sm font-medium text-white transition hover:bg-teal-800 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Agregar
          </button>
        </div>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
    </form>
  );
}