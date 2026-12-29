import { Trash2 } from "lucide-react";
import type { Category } from "../types";

interface CategoryListProps {
  items: Category[];
  onDelete: (id: string) => void;
}

export function CategoryList({ items, onDelete }: CategoryListProps) {
  if (items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        Aún no tienes categorías creadas.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {items.map((cat) => (
        <div
          key={cat.id}
          className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0"
              style={{ backgroundColor: cat.color }}
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-800 truncate">{cat.name}</p>
              <p className="text-xs text-slate-500 capitalize">
                {cat.type}
                {cat.monthly_limit ? ` · Límite: $${Number(cat.monthly_limit).toLocaleString("es-CO")}` : ""}
              </p>
            </div>
          </div>

          <button
            onClick={() => onDelete(cat.id)}
            title="Eliminar categoría"
            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}