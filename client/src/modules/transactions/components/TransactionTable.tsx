import { Pencil, Trash2 } from "lucide-react";
import type { CurrencyCode, Transaction } from "../types";

interface TransactionTableProps {
  items: Transaction[];
  currency?: CurrencyCode;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}

function formatMoney(amount: number | string, currency: CurrencyCode) {
  const formatted = new Intl.NumberFormat(currency === "COP" ? "es-CO" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "COP" ? 0 : 2
  }).format(Number(amount) || 0);
  return formatted.replace(/\u00a0/g, " ");
}

export function TransactionTable({
  items,
  currency = "COP",
  onEdit,
  onDelete
}: TransactionTableProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        No hay movimientos para mostrar en este filtro.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-800">Historial de Movimientos</h2>
        <p className="text-xs text-slate-500">{items.length} registros</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
            <tr>
              <th className="px-4 py-3">Descripción</th>
              <th className="px-4 py-3">Categoría</th>
              <th className="px-4 py-3 text-right">Fecha</th>
              <th className="px-4 py-3 text-right">Monto</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((tx) => {
              const isIncome = tx.type === "ingreso";
              const rowCurrency: CurrencyCode = tx.currency === "USD" ? "USD" : currency;
              return (
                <tr key={tx.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium text-slate-800">{tx.description}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {tx.category_name ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: tx.category_color ?? "#0f766e" }}
                        />
                        {tx.category_name}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">Sin categoría</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-600">
                    {new Date(tx.occurred_at).toLocaleDateString("es-CO")}
                  </td>
                  <td
                    className={`whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums ${
                      isIncome ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {isIncome ? "+" : "-"}
                    {formatMoney(tx.amount, rowCurrency)}{" "}
                    <span className="text-[11px] font-medium text-slate-400">{rowCurrency}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(tx)}
                        title="Editar movimiento"
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(tx.id)}
                        title="Eliminar movimiento"
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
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