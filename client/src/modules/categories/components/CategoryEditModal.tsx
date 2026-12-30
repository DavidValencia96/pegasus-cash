import { createElement, useState, type FormEvent } from "react";
import { X, Loader2 } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import {
  CATEGORY_COLOR_SWATCHES,
  CATEGORY_ICON_OPTIONS,
  getCategoryIcon
} from "../constants";
import type { Category, CategoryType } from "../types";

interface CategoryEditModalProps {
  category: Category;
  currency?: "COP" | "USD";
  onClose: () => void;
  onSaved: (updated: Category) => void;
}

export function CategoryEditModal({
  category,
  currency = "COP",
  onClose,
  onSaved
}: CategoryEditModalProps) {
  const [name, setName] = useState(category.name);
  const [type, setType] = useState<CategoryType>(category.type);
  const [icon, setIcon] = useState(category.icon || "tag");
  const [color, setColor] = useState((category.color || "#0F766E").toUpperCase());
  const [monthlyLimit, setMonthlyLimit] = useState(
    category.monthly_limit !== null && category.monthly_limit !== undefined
      ? String(category.monthly_limit)
      : ""
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function handleSelectType(nextType: CategoryType) {
    setType(nextType);
    if (nextType === "ingreso") {
      setMonthlyLimit("");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError("El nombre debe tener al menos 2 caracteres.");
      return;
    }

    const normalizedLimit =
      type !== "ingreso" && monthlyLimit.trim()
        ? Number(monthlyLimit.replace(",", "."))
        : null;

    if (
      normalizedLimit !== null &&
      (!Number.isFinite(normalizedLimit) || normalizedLimit < 0)
    ) {
      setError("El límite mensual debe ser un número válido.");
      return;
    }

    setSaving(true);
    const res = await apiRequest<Category>(`/api/categories/${category.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        name: trimmedName,
        type,
        icon,
        color,
        monthlyLimit: normalizedLimit
      })
    });

    setSaving(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? "No se pudo actualizar la categoría.");
      return;
    }

    onSaved(res.data);
    onClose();
  }

  const iconComponent = getCategoryIcon(icon);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Editar categoría"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-lg">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
              style={{ backgroundColor: color }}
            >
              {createElement(iconComponent, { className: "h-4 w-4" })}
            </span>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Editar categoría
              </h3>
              <p className="text-xs text-slate-500">
                Personaliza nombre, tipo, ícono, color y límite.
              </p>
            </div>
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
          <div>
            <span className="mb-1 block text-xs font-medium text-slate-600">
              Tipo
            </span>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1">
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
                  onClick={() => handleSelectType(val)}
                  className={`rounded-md py-1.5 text-xs font-medium transition ${
                    type === val
                      ? `bg-white shadow-xs ${activeColor}`
                      : "text-slate-600"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Nombre
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Límite mensual ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                disabled={type === "ingreso"}
                placeholder={type === "ingreso" ? "No aplica" : "Sin límite"}
                value={monthlyLimit}
                onChange={(e) => setMonthlyLimit(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-teal-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Ícono
            </label>
            <select
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            >
              {CATEGORY_ICON_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              Color
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {CATEGORY_COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={`Color ${swatch}`}
                  onClick={() => setColor(swatch.toUpperCase())}
                  className={`h-6 w-6 rounded-full transition ${
                    color.toUpperCase() === swatch.toUpperCase()
                      ? "ring-2 ring-teal-700 ring-offset-2"
                      : "hover:scale-105"
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
              <input
                type="color"
                aria-label="Color personalizado"
                value={color}
                onChange={(e) => setColor(e.target.value.toUpperCase())}
                className="h-7 w-9 cursor-pointer rounded-md border border-slate-300"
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