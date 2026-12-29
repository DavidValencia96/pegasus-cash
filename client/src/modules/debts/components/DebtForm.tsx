import { useState, type FormEvent } from "react";
import { Plus, Loader2 } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import type { Debt } from "../types";

interface DebtFormProps {
  onCreated: (debt: Debt) => void;
}

export function DebtForm({ onCreated }: DebtFormProps) {
  const [creditor, setCreditor] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const res = await apiRequest<Debt>("/api/debts", {
      method: "POST",
      body: JSON.stringify({
        creditor: creditor.trim(),
        totalAmount: Number(totalAmount),
        paidAmount: paidAmount ? Number(paidAmount) : 0,
        dueDate: dueDate || null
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
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
      <h2 className="text-sm font-semibold text-slate-800">Nueva deuda</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <input
          type="text"
          required
          minLength={2}
          maxLength={100}
          placeholder="Acreedor (ej. Tarjeta Banco)"
          value={creditor}
          onChange={(e) => setCreditor(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
        />

        <input
          type="number"
          required
          min="1"
          step="0.01"
          placeholder="Monto total"
          value={totalAmount}
          onChange={(e) => setTotalAmount(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
        />

        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="Abonado (opcional)"
          value={paidAmount}
          onChange={(e) => setPaidAmount(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
        />

        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
        />

        <button
          type="submit"
          disabled={loading}
          className="bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Agregar
        </button>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
    </form>
  );
}