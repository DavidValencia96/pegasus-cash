import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  X
} from "lucide-react";
import { EmptyState } from "../../../components/FeedbackStates";
import { getLocalTimeZone, toDayKeyInTimeZone } from "../../../lib/date";
import type { CurrencyCode, Transaction, TransactionType } from "../types";

const PAGE_SIZE = 10;

interface TransactionTableProps {
  items: Transaction[];
  allCurrencyItems?: Transaction[];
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
  allCurrencyItems,
  currency = "COP",
  onEdit,
  onDelete
}: TransactionTableProps) {
  const timeZone = useMemo(() => getLocalTimeZone(), []);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("__all__");
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all");
  const [currencyFilter, setCurrencyFilter] = useState<"all" | CurrencyCode>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [page, setPage] = useState(1);

  const hasTableDateRange = Boolean(fromDate || toDate);
  const sourceItems = useMemo(() => {
    if (hasTableDateRange && allCurrencyItems && allCurrencyItems.length > 0) {
      return allCurrencyItems;
    }
    return items;
  }, [hasTableDateRange, allCurrencyItems, items]);

  const categoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    let hasUncategorized = false;

    for (const tx of sourceItems) {
      if (tx.category_name) {
        map.set(tx.category_name, tx.category_name);
      } else {
        hasUncategorized = true;
      }
    }

    return {
      names: Array.from(map.values()).sort((a, b) => a.localeCompare(b, "es")),
      hasUncategorized
    };
  }, [sourceItems]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (searchText.trim()) count += 1;
    if (categoryFilter !== "__all__") count += 1;
    if (typeFilter !== "all") count += 1;
    if (currencyFilter !== "all") count += 1;
    if (fromDate || toDate) count += 1;
    if (minAmount || maxAmount) count += 1;
    return count;
  }, [
    searchText,
    categoryFilter,
    typeFilter,
    currencyFilter,
    fromDate,
    toDate,
    minAmount,
    maxAmount
  ]);

  const filteredItems = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const min = minAmount !== "" ? Number(minAmount) : null;
    const max = maxAmount !== "" ? Number(maxAmount) : null;

    return sourceItems.filter((tx) => {
      const rowCurrency: CurrencyCode = tx.currency === "USD" ? "USD" : currency;
      const amount = Number(tx.amount) || 0;
      const day = toDayKeyInTimeZone(tx.occurred_at, timeZone);

      if (q && !tx.description.toLowerCase().includes(q)) return false;
      if (typeFilter !== "all" && tx.type !== typeFilter) return false;
      if (currencyFilter !== "all" && rowCurrency !== currencyFilter) return false;

      if (categoryFilter === "__none__") {
        if (tx.category_name) return false;
      } else if (categoryFilter !== "__all__" && tx.category_name !== categoryFilter) {
        return false;
      }

      if (fromDate && day < fromDate) return false;
      if (toDate && day > toDate) return false;
      if (min !== null && Number.isFinite(min) && amount < min) return false;
      if (max !== null && Number.isFinite(max) && amount > max) return false;

      return true;
    });
  }, [
    sourceItems,
    currency,
    timeZone,
    searchText,
    categoryFilter,
    typeFilter,
    currencyFilter,
    fromDate,
    toDate,
    minAmount,
    maxAmount
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pageItems = filteredItems.slice(startIdx, startIdx + PAGE_SIZE);

  function clearFilters() {
    setSearchText("");
    setCategoryFilter("__all__");
    setTypeFilter("all");
    setCurrencyFilter("all");
    setFromDate("");
    setToDate("");
    setMinAmount("");
    setMaxAmount("");
    setPage(1);
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">Historial de Movimientos</h2>
          <p className="text-xs text-slate-500">
            {filteredItems.length === sourceItems.length
              ? `${sourceItems.length} registros`
              : `${filteredItems.length} de ${sourceItems.length} registros`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {categoryOptions.hasUncategorized && (
            <button
              type="button"
              onClick={() => {
                setFiltersOpen(true);
                setCategoryFilter((prev) => (prev === "__none__" ? "__all__" : "__none__"));
                setPage(1);
              }}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                categoryFilter === "__none__"
                  ? "border-teal-700 bg-teal-50 text-teal-800"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              Sin categoría
            </button>
          )}

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Limpiar
            </button>
          )}

          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-expanded={filtersOpen}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              filtersOpen || activeFilterCount > 0
                ? "border-teal-200 bg-teal-50 text-teal-800"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {filtersOpen ? <X className="h-3.5 w-3.5" /> : <Search className="h-3.5 w-3.5" />}
            {filtersOpen ? "Ocultar" : "Filtrar"}
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-teal-700 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {filtersOpen && (
        <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
            <div className="min-w-0 sm:col-span-2 lg:col-span-4">
              <label className="mb-1 block text-[11px] font-medium text-slate-500">
                Descripción
              </label>
              <input
                type="text"
                placeholder="Buscar concepto..."
                value={searchText}
                onChange={(e) => {
                  setSearchText(e.target.value);
                  setPage(1);
                }}
                className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div className="min-w-0 lg:col-span-4">
              <label className="mb-1 block text-[11px] font-medium text-slate-500">
                Categoría
              </label>
              <select
                aria-label="Filtrar por categoría"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="__all__">Todas las categorías</option>
                {categoryOptions.hasUncategorized && (
                  <option value="__none__">Sin categoría</option>
                )}
                {categoryOptions.names.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0 lg:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Tipo</label>
              <select
                aria-label="Filtrar por tipo"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value as "all" | TransactionType);
                  setPage(1);
                }}
                className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="all">Todos</option>
                <option value="ingreso">Ingresos</option>
                <option value="gasto">Gastos</option>
              </select>
            </div>

            <div className="min-w-0 lg:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Moneda</label>
              <select
                aria-label="Filtrar por moneda"
                value={currencyFilter}
                onChange={(e) => {
                  setCurrencyFilter(e.target.value as "all" | CurrencyCode);
                  setPage(1);
                }}
                className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="all">Todas</option>
                <option value="COP">COP</option>
                <option value="USD">USD</option>
              </select>
            </div>

            <div className="min-w-0 lg:col-span-3">
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Desde</label>
              <input
                type="date"
                aria-label="Desde"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div className="min-w-0 lg:col-span-3">
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Hasta</label>
              <input
                type="date"
                aria-label="Hasta"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div className="min-w-0 lg:col-span-3">
              <label className="mb-1 block text-[11px] font-medium text-slate-500">
                Monto mínimo
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                value={minAmount}
                onChange={(e) => {
                  setMinAmount(e.target.value);
                  setPage(1);
                }}
                className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-800 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div className="min-w-0 lg:col-span-3">
              <label className="mb-1 block text-[11px] font-medium text-slate-500">
                Monto máximo
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Sin tope"
                value={maxAmount}
                onChange={(e) => {
                  setMaxAmount(e.target.value);
                  setPage(1);
                }}
                className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-800 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {pageItems.length === 0 ? (
        <EmptyState
          title={sourceItems.length === 0 ? "Sin movimientos en este período" : "Sin coincidencias"}
          description={
            sourceItems.length === 0
              ? "Registra un ingreso o gasto arriba o cambia el período para ver tu historial."
              : "Ajusta o limpia los filtros de la tabla para ver más registros."
          }
          action={
            activeFilterCount > 0 ? (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Limpiar filtros
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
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
                {pageItems.map((tx) => {
                  const isIncome = tx.type === "ingreso";
                  const rowCurrency: CurrencyCode = tx.currency === "USD" ? "USD" : currency;
                  const dayKey = toDayKeyInTimeZone(tx.occurred_at, timeZone);
                  const [y, m, d] = dayKey.split("-");
                  const formattedDate = y && m && d ? `${d}/${m}/${y}` : dayKey;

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
                        {formattedDate}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums ${
                          isIncome ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {isIncome ? "+" : "-"}
                        {formatMoney(tx.amount, rowCurrency)}{" "}
                        <span className="text-[11px] font-medium text-slate-400">
                          {rowCurrency}
                        </span>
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

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-xs text-slate-600">
              <span>
                Mostrando {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, filteredItems.length)} de{" "}
                {filteredItems.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Anterior
                </button>
                <span className="px-2 font-semibold tabular-nums text-slate-800">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  Siguiente
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}