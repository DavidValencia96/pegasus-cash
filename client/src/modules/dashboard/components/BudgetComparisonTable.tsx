import type { Category } from "../../categories/types";
import type { Transaction } from "../../transactions/types";

interface BudgetComparisonTableProps {
  categories: Category[];
  transactions: Transaction[];
  currency?: "COP" | "USD";
}

function formatMoney(amount: number, currency: "COP" | "USD") {
  const formatted = new Intl.NumberFormat(currency === "COP" ? "es-CO" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "COP" ? 0 : 2
  }).format(amount);
  return formatted.replace(/\u00a0/g, " ");
}

export function BudgetComparisonTable({
  categories,
  transactions,
  currency = "COP"
}: BudgetComparisonTableProps) {
  const spentByCategory = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== "gasto" || !tx.category_id) continue;
    spentByCategory.set(
      tx.category_id,
      (spentByCategory.get(tx.category_id) ?? 0) + (Number(tx.amount) || 0)
    );
  }

  const rows = categories
    .filter((c) => c.type === "gasto")
    .map((cat) => {
      const limit = cat.monthly_limit !== null ? Number(cat.monthly_limit) || 0 : 0;
      const spent = spentByCategory.get(cat.id) ?? 0;
      const usagePct = limit > 0 ? (spent / limit) * 100 : null;
      const variance = limit > 0 ? limit - spent : null;
      return { cat, limit, spent, usagePct, variance };
    })
    .sort((a, b) => b.spent - a.spent);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">
            Presupuestos y comparativa por categoría
          </h2>
          <p className="text-xs text-slate-500">
            Contrasta lo gastado frente al límite mensual configurado en Categorías.
          </p>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">
          No hay categorías de gasto configuradas aún.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-500">
                <th className="py-2 pr-3 font-medium">Categoría</th>
                <th className="px-3 py-2 font-medium text-right">Límite</th>
                <th className="px-3 py-2 font-medium text-right">Gastado</th>
                <th className="px-3 py-2 font-medium">Uso</th>
                <th className="py-2 pl-3 font-medium text-right">Variación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ cat, limit, spent, usagePct, variance }) => {
                const overLimit = usagePct !== null && usagePct > 100;
                const nearLimit = usagePct !== null && usagePct >= 80 && usagePct <= 100;
                const barWidth = usagePct !== null ? Math.min(usagePct, 100) : 0;

                return (
                  <tr key={cat.id} className="text-slate-700">
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: cat.color || "#0F766E" }}
                        />
                        <span className="font-medium text-slate-900">{cat.name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">
                      {limit > 0 ? formatMoney(limit, currency) : "Sin límite"}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-medium text-slate-900">
                      {formatMoney(spent, currency)}
                    </td>
                    <td className="px-3 py-2.5">
                      {usagePct !== null ? (
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${
                                overLimit
                                  ? "bg-rose-600"
                                  : nearLimit
                                    ? "bg-amber-500"
                                    : "bg-teal-600"
                              }`}
                              style={{ width: `${barWidth}%` }}
                            />
                          </div>
                          <span
                            className={`tabular-nums font-medium ${
                              overLimit ? "text-rose-700" : "text-slate-600"
                            }`}
                          >
                            {usagePct.toFixed(0)}%
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td
                      className={`py-2.5 pl-3 text-right tabular-nums font-medium ${
                        variance === null
                          ? "text-slate-400"
                          : variance < 0
                            ? "text-rose-700"
                            : "text-emerald-700"
                      }`}
                    >
                      {variance === null
                        ? "—"
                        : variance < 0
                          ? `Excedido ${formatMoney(Math.abs(variance), currency)}`
                          : `Disponible ${formatMoney(variance, currency)}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}