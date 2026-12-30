import { createElement, useState, type FormEvent } from "react";
import { Plus, Sparkles } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import {
  CATEGORY_COLOR_SWATCHES,
  CATEGORY_ICON_OPTIONS,
  getCategoryIcon,
  pickDefaultCategoryColor
} from "../constants";
import type { Category, CategoryType } from "../types";

interface CategoryFormProps {
  currency: "COP" | "USD";
  existingColors?: string[];
  onCreated: (category: Category) => void;
}

export function CategoryForm({
  currency,
  existingColors = [],
  onCreated
}: CategoryFormProps) {
  const [name, setName] = useState("");
  const [type, setType] = useState<CategoryType>("gasto");
  const [icon, setIcon] = useState<string>(CATEGORY_ICON_OPTIONS[0]?.key ?? "tag");
  const [monthlyLimit, setMonthlyLimit] = useState("");
  const [color, setColor] = useState<string>(() =>
    pickDefaultCategoryColor(existingColors, "gasto")
  );
  const [colorTouched, setColorTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function handleSelectType(nextType: CategoryType) {
    setType(nextType);
    if (!colorTouched) {
      setColor(pickDefaultCategoryColor(existingColors, nextType));
    }
  }

  function handleSelectManualColor(nextColor: string) {
    setColor(nextColor);
    setColorTouched(true);
  }

  function handleSuggestFreeColor() {
    setColor(pickDefaultCategoryColor(existingColors, type));
    setColorTouched(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError("El nombre debe tener al menos 2 caracteres.");
      return;
    }

    const parsedLimit =
      type !== "ingreso" && monthlyLimit.trim() !== ""
        ? Number(monthlyLimit)
        : null;

    if (parsedLimit !== null && (!Number.isFinite(parsedLimit) || parsedLimit < 0)) {
      setError("Ingresa un límite mensual válido.");
      return;
    }

    setSubmitting(true);
    const res = await apiRequest<Category>("/api/categories", {
      method: "POST",
      body: JSON.stringify({
        name: trimmedName,
        type,
        icon,
        color,
        monthlyLimit: parsedLimit
      })
    });
    setSubmitting(false);

    if (!res.ok || !res.data) {
      setError(res.error ?? "No se pudo crear la categoría.");
      return;
    }

    onCreated(res.data);
    setName("");
    setMonthlyLimit("");
    setIcon(CATEGORY_ICON_OPTIONS[0]?.key ?? "tag");
    setColorTouched(false);
    setColor(pickDefaultCategoryColor([...existingColors, res.data.color], type));
  }

  const iconComponent = getCategoryIcon(icon);

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Nueva categoría</h2>
          <p className="text-xs text-slate-500">
            Crea una categoría personalizada con color, ícono y límite.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          {(["gasto", "ingreso", "deuda"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => handleSelectType(item)}
              className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition ${
                type === item
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="sm:col-span-5">
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Nombre
          </label>
          <input
            type="text"
            required
            minLength={2}
            placeholder="Ej. Alimentación, Transporte"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
          />
        </div>

        <div className="sm:col-span-3">
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Límite mensual (opcional)
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            disabled={type === "ingreso"}
            placeholder={
              type === "ingreso" ? "No aplica" : `${currency} Ej. 300000`
            }
            value={monthlyLimit}
            onChange={(e) => setMonthlyLimit(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums text-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
          />
        </div>

        <div className="sm:col-span-4">
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Ícono
          </label>
          <div className="flex items-center gap-2">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
              style={{ backgroundColor: color }}
            >
              {createElement(iconComponent, { className: "h-4 w-4" })}
            </span>
            <select
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
            >
              {CATEGORY_ICON_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-slate-700">Color:</span>
          {CATEGORY_COLOR_SWATCHES.map((hex) => {
            const active = color.toUpperCase() === hex.toUpperCase();
            return (
              <button
                key={hex}
                type="button"
                aria-label={`Color ${hex}`}
                onClick={() => handleSelectManualColor(hex)}
                className={`h-6 w-6 rounded-full border transition ${
                  active
                    ? "scale-110 border-slate-900 ring-2 ring-slate-300"
                    : "border-transparent hover:scale-105"
                }`}
                style={{ backgroundColor: hex }}
              />
            );
          })}
          <input
            type="color"
            aria-label="Color personalizado"
            value={color}
            onChange={(e) => handleSelectManualColor(e.target.value)}
            className="ml-1 h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSuggestFreeColor}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Sugerir libre
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            {submitting ? "Guardando..." : "Agregar"}
          </button>
        </div>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
    </form>
  );
}