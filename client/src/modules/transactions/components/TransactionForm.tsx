import { useState, type FormEvent } from "react";
import { Plus, Loader2 } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import type { Category } from "../../categories/types";
import type { Transaction } from "../types";

interface TransactionFormProps {
  categories: Category[];
  onCreated: (tx: Transaction) => void;
}

export function TransactionForm({ categories, onCreated }: TransactionFormProps) {
  const [type, setType] = useState<"gasto" | "ingreso">("gasto");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const filteredCategories = categories.filter((c) => c.type === type);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const res = await apiRequest<Transaction>("/api/transactions", {
      method: "POST",
      body: JSON.stringify({
        type,
        amount: Number(amount),
        description: description.trim(),
        categoryId: categoryId || null
      })
    });

    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? "No se pudo registrar el movimiento");
      return;
    }

    onCreated(res.data);
    setAmount("");
    setDescription("");
    setCategoryId("");
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
      <h2 className="text-sm font-semibold text-slate-800">Nuevo movimiento</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value as "gasto" | "ingreso");
            setCategoryId("");
          }}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
        >
          <option value="gasto">Gasto</option>
          <option value="ingreso">Ingreso</option>
        </select>

        <input
          type="number"
          required
          min="1"
          step="0.01"
          placeholder="Monto"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
        />

        <input
          type="text"
          required
          minLength={2}
          maxLength={255}
          placeholder="Descripción (ej. Mercado)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
        />

        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
        >
          <option value="">Sin categoría</option>
          {filteredCategories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>

        <button
          type="submit"
          disabled={loading}
          className="bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Registrar
        </button>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
    </form>
  );
}