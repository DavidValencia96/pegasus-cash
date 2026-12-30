import { createElement, useState, type FormEvent } from "react";
import { Plus, Loader2 } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import {
  CATEGORY_COLOR_SWATCHES,
  CATEGORY_ICON_OPTIONS,
  getCategoryIcon
} from "../constants";
import type { Category, CategoryType } from "../types";

interface CategoryFormProps {
  currency?: "COP" | "USD";
  onCreated: (category: Category) => void;
}

export function CategoryForm({ currency = "COP", onCreated }: CategoryFormProps) {
  const [name, setName] = useState("");
  const [type, setType] = useState<CategoryType>("gasto");
  const [icon, setIcon] = useState("tag");
  const [color, setColor] = useState<string>(CATEGORY_COLOR_SWATCHES[0]);
  const [monthlyLimit, setMonthlyLimit] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const normalizedLimit = monthlyLimit.trim()
      ? Number(monthlyLimit.replace(",", "."))
      : null;

    if (normalizedLimit !== null && (!Number.isFinite(normalizedLimit) || normalizedLimit < 0)) {
      setLoading(false);
      setError("El límite mensual debe ser un número válido.");
      return;
    }

    const res = await apiRequest<Category>("/api/categories", {
      method: "POST",
      body: JSON.stringify({
        name: name.trim(),
        type,
        icon,
        color,
        monthlyLimit: normalizedLimit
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
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">Nueva categoría</h2>
          <p className="text-xs text-slate-500">
            Crea una categoría personalizada con color, ícono y límite.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          {(
            [
              ["gasto", "Gasto", "text-rose-700"],
              ["ingreso", "Ingreso", "text-emerald-700"],
              ["deuda", "Deuda", "text-amber-700"]
            ] as const
          ).map(([val, label, activeColor]) => (
            <button
              key={val}
              type="button"
              onClick={() => setType(val)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                type === val
                  ? `bg-white shadow-xs ${activeColor}`
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-4">
          <label className="mb-1 block text-xs font-medium text-slate-600">Nombre</label>
          <input
            type="text"
            required
            minLength={2}
            maxLength={60}
            placeholder="Ej. Alimentación, Transporte"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="lg:col-span-3">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Límite mensual (opcional)
          </label>
          <div className="flex items-center rounded-lg border border-slate-300 bg-white px-2.5 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/20">
            <span className="mr-1.5 text-xs font-medium text-slate-400">{currency}</span>
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="Ej. 300000"
              value={monthlyLimit}
              onChange={(e) => setMonthlyLimit(e.target.value)}
              className="w-full py-2 text-sm tabular-nums text-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="lg:col-span-3">
          <label className="mb-1 block text-xs font-medium text-slate-600">Ícono</label>
          <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
            <span
              className="flex h-6 w-6 items-center justify-center rounded-md text-white"
              style={{ backgroundColor: color }}
            >
              {createElement(getCategoryIcon(icon), { className: "h-3.5 w-3.5" })}
            </span>
            <select
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              className="w-full bg-transparent text-sm text-slate-800 focus:outline-none"
            >
              {CATEGORY_ICON_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="lg:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-sm font-medium text-white transition hover:bg-teal-800 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Agregar
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span className="text-xs font-medium text-slate-500">Color:</span>
        {CATEGORY_COLOR_SWATCHES.map((swatch) => (
          <button
            key={swatch}
            type="button"
            onClick={() => setColor(swatch)}
            aria-label={`Color ${swatch}`}
            className={`h-6 w-6 rounded-full transition ${
              color.toLowerCase() === swatch.toLowerCase()
                ? "ring-2 ring-teal-700 ring-offset-2"
                : "hover:scale-105"
            }`}
            style={{ backgroundColor: swatch }}
          />
        ))}
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          title="Color personalizado"
          className="h-7 w-9 cursor-pointer rounded-md border border-slate-300"
        />
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
    </form>
  );
}