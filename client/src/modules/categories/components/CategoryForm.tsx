import { useState, type FormEvent } from "react";
import { Plus, Loader2 } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import type { Category } from "../types";

interface CategoryFormProps {
  onCreated: (category: Category) => void;
}

export function CategoryForm({ onCreated }: CategoryFormProps) {
  const [name, setName] = useState("");
  const [type, setType] = useState<"gasto" | "ingreso" | "deuda">("gasto");
  const [color, setColor] = useState("#0F766E");
  const [monthlyLimit, setMonthlyLimit] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const res = await apiRequest<Category>("/api/categories", {
      method: "POST",
      body: JSON.stringify({
        name: name.trim(),
        type,
        icon: "tag",
        color,
        monthlyLimit: monthlyLimit ? Number(monthlyLimit) : null
      })
    });

    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? "No se pudo crear la categoría");
      return;
    }

    onCreated(res.data);
    setName("");
    setMonthlyLimit("");
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
      <h2 className="text-sm font-semibold text-slate-800">Nueva categoría</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <input
          type="text"
          required
          minLength={2}
          maxLength={60}
          placeholder="Nombre (ej. Comida)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
        />

        <select
          value={type}
          onChange={(e) => setType(e.target.value as "gasto" | "ingreso" | "deuda")}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
        >
          <option value="gasto">Gasto</option>
          <option value="ingreso">Ingreso</option>
          <option value="deuda">Deuda</option>
        </select>

        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="Límite mensual (opcional)"
          value={monthlyLimit}
          onChange={(e) => setMonthlyLimit(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
        />

        <div className="flex items-center gap-2">
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-10 h-9 border border-slate-300 rounded-lg cursor-pointer"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex-1 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Agregar
          </button>
        </div>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
    </form>
  );
}