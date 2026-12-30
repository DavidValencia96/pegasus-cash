import { useState, type FormEvent } from "react";
import { Plus, Loader2, ArrowDownCircle, ArrowUpCircle } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import type { Category } from "../../categories/types";
import type { Transaction, TransactionType } from "../types";
import type { CurrencyCode, QuickCapturePrefs } from "../hooks/useQuickCapturePrefs";

interface TransactionFormProps {
  categories: Category[];
  currency?: CurrencyCode;
  prefs?: QuickCapturePrefs;
  onPrefsChange?: (next: QuickCapturePrefs) => void;
  onCreated: (tx: Transaction) => void;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

function resolveCategoryForType(
  categories: Category[],
  prefs: QuickCapturePrefs | undefined,
  txType: TransactionType
): string {
  if (!prefs) return "";
  const candidate =
    txType === "ingreso"
      ? (prefs.lastIncomeCategoryId ?? (prefs.lastType === "ingreso" ? prefs.lastCategoryId : null))
      : (prefs.lastExpenseCategoryId ?? (prefs.lastType === "gasto" ? prefs.lastCategoryId : null));
  if (!candidate) return "";
  return categories.some((c) => c.id === candidate && c.type === txType) ? candidate : "";
}

export function TransactionForm({
  categories,
  currency = "COP",
  prefs,
  onPrefsChange,
  onCreated
}: TransactionFormProps) {
  const [type, setType] = useState<TransactionType>(prefs?.lastType ?? "gasto");
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(
    prefs?.lastCurrency ?? currency
  );
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [expenseCategoryId, setExpenseCategoryId] = useState(() =>
    resolveCategoryForType(categories, prefs, "gasto")
  );
  const [incomeCategoryId, setIncomeCategoryId] = useState(() =>
    resolveCategoryForType(categories, prefs, "ingreso")
  );
  const [occurredAt, setOccurredAt] = useState(todayIso);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const categoryId = type === "ingreso" ? incomeCategoryId : expenseCategoryId;
  const filteredCategories = categories.filter((c) => c.type === type);

  function handleChangeCategory(nextId: string) {
    if (type === "ingreso") setIncomeCategoryId(nextId);
    else setExpenseCategoryId(nextId);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Ingresa un monto válido mayor a 0.");
      return;
    }

    setLoading(true);
    const res = await apiRequest<Transaction>("/api/transactions", {
      method: "POST",
      body: JSON.stringify({
        type,
        amount: numericAmount,
        currency: selectedCurrency,
        description: description.trim(),
        categoryId: categoryId || null,
        occurredAt
      })
    });

    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? "No se pudo registrar el movimiento");
      return;
    }

    const nextExpenseCat = expenseCategoryId || null;
    const nextIncomeCat = incomeCategoryId || null;
    onPrefsChange?.({
      lastType: type,
      lastCategoryId: categoryId || null,
      lastExpenseCategoryId: nextExpenseCat,
      lastIncomeCategoryId: nextIncomeCat,
      lastCurrency: selectedCurrency
    });

    onCreated(res.data);
    setAmount("");
    setDescription("");
    setOccurredAt(todayIso());
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">Nuevo movimiento</h2>
          <p className="text-xs text-slate-500">Registra un nuevo ingreso o gasto en tu cuenta.</p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => setType("gasto")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              type === "gasto"
                ? "bg-white text-rose-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ArrowDownCircle className="h-3.5 w-3.5" />
            Gasto
          </button>
          <button
            type="button"
            onClick={() => setType("ingreso")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              type === "ingreso"
                ? "bg-white text-emerald-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ArrowUpCircle className="h-3.5 w-3.5" />
            Ingreso
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-600">Monto</label>
          <div className="flex items-center rounded-lg border border-slate-300 bg-white px-2 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/20">
            <select
              aria-label="Moneda"
              value={selectedCurrency}
              onChange={(e) => setSelectedCurrency(e.target.value as CurrencyCode)}
              className="mr-1 bg-transparent text-xs font-semibold text-slate-600 focus:outline-none"
            >
              <option value="COP">COP</option>
              <option value="USD">USD</option>
            </select>
            <input
              type="number"
              required
              min="1"
              step="0.01"
              placeholder="35000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full py-2 text-sm tabular-nums text-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="lg:col-span-4">
          <label className="mb-1 block text-xs font-medium text-slate-600">Descripción</label>
          <input
            type="text"
            required
            minLength={2}
            maxLength={255}
            placeholder="Ej. Compra de mercado"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="lg:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-600">Categoría</label>
          <select
            value={categoryId}
            onChange={(e) => handleChangeCategory(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          >
            <option value="">Sin categoría</option>
            {filteredCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-600">Fecha</label>
          <input
            type="date"
            value={occurredAt}
            onChange={(e) => setOccurredAt(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="lg:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-sm font-medium text-white transition hover:bg-teal-800 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Registrar
          </button>
        </div>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
    </form>
  );
}