import { useMemo } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { formatMoney } from "../../../lib/formatMoney";
import { getLocalTimeZone, toDayKeyInTimeZone } from "../../../lib/date";
import type { CurrencyCode, Transaction } from "../../transactions/types";
import type { Debt } from "../../debts/types";

interface RecentActivityCardProps {
  transactions: Transaction[];
  debts: Debt[];
  currency?: CurrencyCode;
  onEditTransaction?: (tx: Transaction) => void;
  onDeleteTransaction?: (tx: Transaction) => void;
}

function formatDayEsCo(value: string, timeZone: string): string {
  const key = toDayKeyInTimeZone(value, timeZone);
  const [y, m, d] = key.split("-");
  return y && m && d ? `${d}/${m}/${y}` : key;
}

export function RecentActivityCard({
  transactions,
  debts,
  currency = "COP",
  onEditTransaction,
  onDeleteTransaction
}: RecentActivityCardProps) {
  const timeZone = useMemo(() => getLocalTimeZone(), []);
  const recentTx = transactions.slice(0, 4);

  const upcomingDebts = useMemo(() => {
    return debts
      .filter((d) => {
        if (d.status === "pagada") return false;
        const debtCurrency: CurrencyCode = d.currency === "USD" ? "USD" : "COP";
        return debtCurrency === currency;
      })
      .sort((a, b) => {
        const dateA = a.due_date ? new Date(a.due_date).getTime() : Number.MAX_SAFE_INTEGER;
        const dateB = b.due_date ? new Date(b.due_date).getTime() : Number.MAX_SAFE_INTEGER;
        return dateA - dateB;
      })
      .slice(0, 3);
  }, [debts, currency]);

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div>
        <h2 className="text-sm font-semibold text-slate-800">Actividad y vencimientos</h2>
        <p className="text-xs text-slate-500">Últimos movimientos y saldos por vigilar.</p>
      </div>

      <div className="space-y-2">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
          Movimientos recientes
        </p>
        {recentTx.length === 0 ? (
          <p className="text-xs text-slate-500">Sin movimientos registrados.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-xs">
            {recentTx.map((tx) => {
              const rowCurrency: CurrencyCode = tx.currency === "USD" ? "USD" : "COP";
              return (
                <li key={tx.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800">{tx.description}</p>
                    <p className="text-[11px] text-slate-400">
                      {tx.category_name ?? "Sin categoría"} ·{" "}
                      {formatDayEsCo(tx.occurred_at, timeZone)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`font-semibold tabular-nums ${
                        tx.type === "ingreso" ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {tx.type === "ingreso" ? "+" : "-"}
                      {formatMoney(Number(tx.amount) || 0, rowCurrency)}{" "}
                      <span className="text-[10px] font-normal text-slate-400">{rowCurrency}</span>
                    </span>
                    {onEditTransaction && (
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        aria-label={`Editar movimiento ${tx.description}`}
                        className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-teal-700"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {onDeleteTransaction && (
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx)}
                        aria-label={`Eliminar movimiento ${tx.description}`}
                        className="rounded-md p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-2 border-t border-slate-100 pt-3">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
          Deudas pendientes ({currency})
        </p>
        {upcomingDebts.length === 0 ? (
          <p className="text-xs text-emerald-700">No tienes deudas pendientes.</p>
        ) : (
          <ul className="space-y-1.5 text-xs">
            {upcomingDebts.map((debt) => {
              const pending = Math.max(
                (Number(debt.total_amount) || 0) - (Number(debt.paid_amount) || 0),
                0
              );
              return (
                <li
                  key={debt.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5"
                >
                  <span className="truncate font-medium text-slate-800">{debt.creditor}</span>
                  <span className="font-semibold tabular-nums text-amber-800">
                    {formatMoney(pending, currency)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}