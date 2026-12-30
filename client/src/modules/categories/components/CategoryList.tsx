import { createElement } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { getCategoryIcon } from "../constants";
import type { Category } from "../types";

interface CategoryListProps {
  items: Category[];
  currency?: "COP" | "USD";
  onEdit: (category: Category) => void;
  onDelete: (id: string) => void;
}

const TYPE_BADGE: Record<
  Category["type"],
  { label: string; className: string }
> = {
  gasto: { label: "Gasto", className: "bg-rose-50 text-rose-700" },
  ingreso: { label: "Ingreso", className: "bg-emerald-50 text-emerald-700" },
  deuda: { label: "Deuda", className: "bg-amber-50 text-amber-700" }
};

function formatMoney(amount: number, currency: "COP" | "USD") {
  return new Intl.NumberFormat(currency === "COP" ? "es-CO" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "COP" ? 0 : 2
  }).format(amount);
}

export function CategoryList({
  items,
  currency = "COP",
  onEdit,
  onDelete
}: CategoryListProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        No hay categorías que coincidan con el filtro o búsqueda actual.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((cat) => {
        const iconComponent = getCategoryIcon(cat.icon);
        const badge = TYPE_BADGE[cat.type];
        const limitNum =
          cat.monthly_limit !== null ? Number(cat.monthly_limit) : null;

        return (
          <div
            key={cat.id}
            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                  style={{ backgroundColor: cat.color || "#0F766E" }}
                >
                  {createElement(iconComponent, { className: "h-4 w-4" })}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {cat.name}
                  </p>
                  <span
                    className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onEdit(cat)}
                  title="Editar categoría"
                  aria-label={`Editar ${cat.name}`}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(cat.id)}
                  title="Eliminar categoría"
                  aria-label={`Eliminar ${cat.name}`}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-2.5 text-xs text-slate-500">
              {limitNum !== null && Number.isFinite(limitNum) && limitNum > 0 ? (
                <div className="flex items-center justify-between tabular-nums">
                  <span>Límite mensual</span>
                  <span className="font-medium text-slate-700">
                    {formatMoney(limitNum, currency)}
                  </span>
                </div>
              ) : (
                <span>Sin límite mensual configurado</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}