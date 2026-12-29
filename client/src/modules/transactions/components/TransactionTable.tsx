import { Trash2 } from "lucide-react";
import type { Transaction } from "../types";

interface TransactionTableProps {
  items: Transaction[];
  onDelete: (id: string) => void;
}

export function TransactionTable({ items, onDelete }: TransactionTableProps) {
  if (items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        No hay movimientos para mostrar.
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 font-medium">Descripción</th>
              <th className="px-4 py-3 font-medium">Categoría</th>
              <th className="px-4 py-3 font-medium">Fecha</th>
              <th className="px-4 py-3 font-medium text-right">Monto</th>
              <th className="px-4 py-3 w-12" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((tx) => {
              const isIncome = tx.type === "ingreso";
              return (
                <tr key={tx.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium text-slate-800">{tx.description}</td>
                  <td className="px-4 py-3 text-slate-500">
                    {tx.category_name ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: tx.category_color ?? "#94a3b8" }}
                        />
                        {tx.category_name}
                      </span>
                    ) : (
                      "Sin categoría"
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                    {new Date(tx.occurred_at).toLocaleDateString("es-CO")}
                  </td>
                  <td
                    className={`px-4 py-3 font-semibold text-right whitespace-nowrap ${
                      isIncome ? "text-emerald-600" : "text-red-600"
                    }`}
                  >
                    {isIncome ? "+" : "-"}${Number(tx.amount).toLocaleString("es-CO")}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => onDelete(tx.id)}
                      title="Eliminar movimiento"
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}