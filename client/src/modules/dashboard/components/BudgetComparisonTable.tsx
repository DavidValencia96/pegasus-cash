import { useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Pencil, Trash2 } from "lucide-react";
import { formatMoney } from "../../../lib/formatMoney";
import { getLocalTimeZone, toDayKeyInTimeZone } from "../../../lib/date";
import type { Category } from "../../categories/types";
import type { CurrencyCode, Transaction } from "../../transactions/types";

interface BudgetComparisonTableProps {
  categories: Category[];
  transactions: Transaction[];
  currency?: CurrencyCode;
  pageSize?: number;
  onEditTransaction?: (tx: Transaction) => void;
  onDeleteTransaction?: (tx: Transaction) => void;
}

function formatDayEsCo(value: string, timeZone: string): string {
  const key = toDayKeyInTimeZone(value, timeZone);
  const [y, m, d] = key.split("-");
  return y && m && d ? `${d}/${m}/${y}` : key;
}

export function BudgetComparisonTable({
  categories,
  transactions,
  currency = "COP",
  pageSize = 3,
  onEditTransaction,
  onDeleteTransaction
}: BudgetComparisonTableProps) {
  const timeZone = useMemo(() => getLocalTimeZone(), []);
  const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(null);
  const [pageByCategory, setPageByCategory] = useState<Record<string, number>>({});

  const spentByCategory = new Map<string, number>();
  const txByCategory = new Map<string, Transaction[]>();
  let hiddenOtherCurrencyCount = 0;

  for (const tx of transactions) {
    if (tx.type !== "gasto" || !tx.category_id) continue;
    const txCurrency: CurrencyCode = tx.currency === "USD" ? "USD" : "COP";
    if (txCurrency !== currency) {
      hiddenOtherCurrencyCount += 1;
      continue;
    }

    const amount = Number(tx.amount) || 0;
    spentByCategory.set(tx.category_id, (spentByCategory.get(tx.category_id) ?? 0) + amount);

    const list = txByCategory.get(tx.category_id) ?? [];
    list.push(tx);
    txByCategory.set(tx.category_id, list);
  }

  const rows = categories
    .filter((c) => c.type === "gasto")
    .map((cat) => {
      const limit = cat.monthly_limit !== null ? Number(cat.monthly_limit) || 0 : 0;
      const spent = spentByCategory.get(cat.id) ?? 0;
      const usagePct = limit > 0 ? (spent / limit) * 100 : null;
      const variance = limit > 0 ? limit - spent : null;
      const catTransactions = txByCategory.get(cat.id) ?? [];
      return { cat, limit, spent, usagePct, variance, catTransactions };
    })
    .sort((a, b) => b.spent - a.spent);

  const otherCurrency: CurrencyCode = currency === "COP" ? "USD" : "COP";

  function toggleCategory(categoryId: string) {
    setExpandedCategoryId((prev) => (prev === categoryId ? null : categoryId));
  }

  function setPage(categoryId: string, nextPage: number) {
    setPageByCategory((prev) => ({ ...prev, [categoryId]: nextPage }));
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">
            Presupuestos y comparativa por categoría
          </h2>
          <p className="text-xs text-slate-500">
            Contrasta lo gastado en {currency} frente al límite mensual configurado en Categorías.
          </p>
        </div>
        {hiddenOtherCurrencyCount > 0 && (
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            {hiddenOtherCurrencyCount} gasto(s) en {otherCurrency} excluidos de este cálculo
          </span>
        )}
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
                <th className="px-3 py-2 text-right font-medium">Límite</th>
                <th className="px-3 py-2 text-right font-medium">Gastado ({currency})</th>
                <th className="px-3 py-2 font-medium">Uso</th>
                <th className="py-2 pl-3 text-right font-medium">Variación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ cat, limit, spent, usagePct, variance, catTransactions }) => {
                const isExpanded = expandedCategoryId === cat.id;
                const overLimit = usagePct !== null && usagePct > 100;
                const nearLimit = usagePct !== null && usagePct >= 80 && usagePct <= 100;
                const barWidth = usagePct !== null ? Math.min(usagePct, 100) : 0;

                const totalItems = catTransactions.length;
                const totalPages = Math.max(Math.ceil(totalItems / pageSize), 1);
                const currentPage = Math.min(Math.max(pageByCategory[cat.id] ?? 1, 1), totalPages);
                const startIdx = (currentPage - 1) * pageSize;
                const paginatedItems = catTransactions.slice(startIdx, startIdx + pageSize);

                return (
                  <FragmentRow
                    key={cat.id}
                    cat={cat}
                    limit={limit}
                    spent={spent}
                    usagePct={usagePct}
                    variance={variance}
                    currency={currency}
                    timeZone={timeZone}
                    isExpanded={isExpanded}
                    overLimit={overLimit}
                    nearLimit={nearLimit}
                    barWidth={barWidth}
                    totalItems={totalItems}
                    totalPages={totalPages}
                    currentPage={currentPage}
                    pageSize={pageSize}
                    startIdx={startIdx}
                    paginatedItems={paginatedItems}
                    onToggle={() => toggleCategory(cat.id)}
                    onPageChange={(nextPage) => setPage(cat.id, nextPage)}
                    onEditTransaction={onEditTransaction}
                    onDeleteTransaction={onDeleteTransaction}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

interface FragmentRowProps {
  cat: Category;
  limit: number;
  spent: number;
  usagePct: number | null;
  variance: number | null;
  currency: CurrencyCode;
  timeZone: string;
  isExpanded: boolean;
  overLimit: boolean;
  nearLimit: boolean;
  barWidth: number;
  totalItems: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
  startIdx: number;
  paginatedItems: Transaction[];
  onToggle: () => void;
  onPageChange: (page: number) => void;
  onEditTransaction?: (tx: Transaction) => void;
  onDeleteTransaction?: (tx: Transaction) => void;
}

function FragmentRow({
  cat,
  limit,
  spent,
  usagePct,
  variance,
  currency,
  timeZone,
  isExpanded,
  overLimit,
  nearLimit,
  barWidth,
  totalItems,
  totalPages,
  currentPage,
  pageSize,
  startIdx,
  paginatedItems,
  onToggle,
  onPageChange,
  onEditTransaction,
  onDeleteTransaction
}: FragmentRowProps) {
  const showActions = Boolean(onEditTransaction || onDeleteTransaction);

  return (
    <>
      <tr className="text-slate-700 hover:bg-slate-50/60">
        <td className="py-2.5 pr-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={isExpanded}
              aria-label={
                isExpanded
                  ? `Ocultar movimientos de ${cat.name}`
                  : `Ver movimientos de ${cat.name}`
              }
              className="inline-flex items-center gap-1.5 rounded-md py-0.5 pr-1 text-left transition hover:bg-slate-100"
            >
              {isExpanded ? (
                <ChevronUp className="h-3.5 w-3.5 text-slate-500" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
              )}
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: cat.color || "#0F766E" }}
              />
              <span className="font-medium text-slate-900">{cat.name}</span>
            </button>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-600">
              {totalItems} mov.
            </span>
          </div>
        </td>
        <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">
          {limit > 0 ? `${formatMoney(limit, currency)} ${currency}` : "Sin límite"}
        </td>
        <td className="px-3 py-2.5 text-right font-medium tabular-nums text-slate-900">
          {formatMoney(spent, currency)} {currency}
        </td>
        <td className="px-3 py-2.5">
          {usagePct !== null ? (
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${
                    overLimit ? "bg-rose-600" : nearLimit ? "bg-amber-500" : "bg-teal-600"
                  }`}
                  style={{ width: `${barWidth}%` }}
                />
              </div>
              <span
                className={`font-medium tabular-nums ${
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
          className={`py-2.5 pl-3 text-right font-medium tabular-nums ${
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
              ? `Excedido ${formatMoney(Math.abs(variance), currency)} ${currency}`
              : `Disponible ${formatMoney(variance, currency)} ${currency}`}
        </td>
      </tr>

      {isExpanded && (
        <tr className="bg-slate-50/70">
          <td colSpan={5} className="px-4 py-3">
            <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white">
              {totalItems === 0 ? (
                <p className="px-4 py-3 text-xs text-slate-500">
                  No hay gastos en {currency} asociados a {cat.name} en este período.
                </p>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                          <th className="px-3.5 py-2">Concepto</th>
                          <th className="px-3.5 py-2">Tipo</th>
                          <th className="px-3.5 py-2">Origen</th>
                          <th className="px-3.5 py-2">Fecha</th>
                          <th className="px-3.5 py-2 text-right">Monto</th>
                          {showActions && (
                            <th className="px-3.5 py-2 text-right">Acciones</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {paginatedItems.map((tx) => {
                          const isIncome = tx.type === "ingreso";
                          return (
                            <tr key={tx.id} className="text-slate-700">
                              <td className="px-3.5 py-2 font-medium text-slate-800">
                                {tx.description}
                              </td>
                              <td className="px-3.5 py-2">
                                <span
                                  className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                    isIncome
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-rose-50 text-rose-700"
                                  }`}
                                >
                                  {isIncome ? "Ingreso" : "Gasto"}
                                </span>
                              </td>
                              <td className="px-3.5 py-2 text-slate-500">{tx.origin ?? "web"}</td>
                              <td className="whitespace-nowrap px-3.5 py-2 tabular-nums text-slate-500">
                                {formatDayEsCo(tx.occurred_at, timeZone)}
                              </td>
                              <td
                                className={`whitespace-nowrap px-3.5 py-2 text-right font-semibold tabular-nums ${
                                  isIncome ? "text-emerald-700" : "text-rose-700"
                                }`}
                              >
                                {isIncome ? "+" : "-"}
                                {formatMoney(Number(tx.amount) || 0, currency)} {currency}
                              </td>
                              {showActions && (
                                <td className="whitespace-nowrap px-3.5 py-2 text-right">
                                  <div className="inline-flex items-center justify-end gap-1">
                                    {onEditTransaction && (
                                      <button
                                        type="button"
                                        onClick={() => onEditTransaction(tx)}
                                        aria-label={`Editar movimiento ${tx.description}`}
                                        className="rounded-md p-1 text-slate-500 transition hover:bg-slate-100 hover:text-teal-700"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                    {onDeleteTransaction && (
                                      <button
                                        type="button"
                                        onClick={() => onDeleteTransaction(tx)}
                                        aria-label={`Eliminar movimiento ${tx.description}`}
                                        className="rounded-md p-1 text-slate-500 transition hover:bg-rose-50 hover:text-rose-700"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-3.5 py-2 text-[11px] text-slate-500">
                    <div className="flex items-center gap-1.5">
                      {totalPages > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={currentPage <= 1}
                            onClick={() => onPageChange(currentPage - 1)}
                            aria-label="Página anterior"
                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-1.5 font-medium tabular-nums text-slate-700">
                            Página {currentPage} de {totalPages}
                          </span>
                          <button
                            type="button"
                            disabled={currentPage >= totalPages}
                            onClick={() => onPageChange(currentPage + 1)}
                            aria-label="Página siguiente"
                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                          >
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="tabular-nums">
                        Mostrando {startIdx + 1}–{Math.min(startIdx + pageSize, totalItems)} de{" "}
                        {totalItems}
                      </span>
                      <button
                        type="button"
                        onClick={onToggle}
                        className="font-medium text-teal-700 hover:text-teal-900 hover:underline"
                      >
                        Ocultar
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}