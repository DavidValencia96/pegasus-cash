import { Trash2 } from "lucide-react";
import type { Debt } from "../types";

interface DebtListProps {
  items: Debt[];
  onDelete: (id: string) => void;
}

const statusStyles: Record<Debt["status"], string> = {
  pendiente: "bg-amber-50 text-amber-700 border-amber-200",
  en_progreso: "bg-blue-50 text-blue-700 border-blue-200",
  pagada: "bg-emerald-50 text-emerald-700 border-emerald-200",
  vencida: "bg-red-50 text-red-700 border-red-200"
};

const statusLabels: Record<Debt["status"], string> = {
  pendiente: "Pendiente",
  en_progreso: "En progreso",
  pagada: "Pagada",
  vencida: "Vencida"
};

export function DebtList({ items, onDelete }: DebtListProps) {
  if (items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        Aún no tienes deudas registradas.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {items.map((debt) => {
        const total = Number(debt.total_amount);
        const paid = Number(debt.paid_amount);
        const pending = Math.max(total - paid, 0);
        const progress = total > 0 ? Math.min((paid / total) * 100, 100) : 0;

        return (
          <div key={debt.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-slate-900">{debt.creditor}</h3>
                {debt.due_date && (
                  <p className="text-xs text-slate-500">
                    Vence: {new Date(debt.due_date).toLocaleDateString("es-CO")}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${statusStyles[debt.status]}`}>
                  {statusLabels[debt.status]}
                </span>
                <button
                  onClick={() => onDelete(debt.id)}
                  title="Eliminar deuda"
                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-600 rounded-full transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>Pagado: ${paid.toLocaleString("es-CO")}</span>
                <span>Resta: ${pending.toLocaleString("es-CO")}</span>
              </div>
            </div>

            <p className="text-xs text-slate-500 text-right">
              Total: <strong className="text-slate-800">${total.toLocaleString("es-CO")}</strong>
            </p>
          </div>
        );
      })}
    </div>
  );
}