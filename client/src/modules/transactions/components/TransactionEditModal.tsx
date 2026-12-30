import { useState, type FormEvent } from "react";
import { X, Loader2 } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import type { Category } from "../../categories/types";
import type { CurrencyCode, Transaction, TransactionType } from "../types";
import { CategoryBudgetSemaphore } from "./CategoryBudgetSemaphore";

interface TransactionEditModalProps {
  transaction: Transaction;
  categories: Category[];
  transactions?: Transaction[];
  currency?: CurrencyCode;
  onClose: () => void;
  onSaved: (updated: Transaction) => void;
}

export function TransactionEditModal({
  transaction,
  categories,
  transactions = [],
  currency = "COP",
  onClose,
  onSaved
}: TransactionEditModalProps) {
  const [type, setType] = useState<TransactionType>(transaction.type);
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(
    transaction.currency === "USD" ? "USD" : currency
  );
  const [amount, setAmount] = useState(String(transaction.amount));
  const [description, setDescription] = useState(transaction.description);
  const [categoryId, setCategoryId] = useState(transaction.category_id ?? "");
  const [occurredAt, setOccurredAt] = useState(
    transaction.occurred_at ? transaction.occurred_at.slice(0, 10) : ""
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const filteredCategories = categories.filter((c) => c.type === type);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Ingresa un monto válido mayor a 0.");
      return;
    }

    setSaving(true);
    const res = await apiRequest<Transaction>(`/api/transactions/${transaction.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        type,
        amount: numericAmount,
        currency: selectedCurrency,
        description: description.trim(),
        categoryId: categoryId || null,
        occurredAt: occurredAt || undefined
      })
    });

    setSaving(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? "No se pudo actualizar el movimiento.");
      return;
    }

    onSaved(res.data);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-lg">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Editar movimiento</h3>
            <p className="text-xs text-slate-500">Modifica los datos del registro seleccionado.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => {
                setType("gasto");
                setCategoryId("");
              }}
              className={`rounded-md py-1.5 text-xs font-medium ${
                type === "gasto" ? "bg-white text-rose-700 shadow-xs" : "text-slate-600"
              }`}
            >
              Gasto
            </button>
            <button
              type="button"
              onClick={() => {
                setType("ingreso");
                setCategoryId("");
              }}
              className={`rounded-md py-1.5 text-xs font-medium ${
                type === "ingreso" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600"
              }`}
            >
              Ingreso
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Moneda</label>
              <select
                value={selectedCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value as CurrencyCode)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="COP">COP</option>
                <option value="USD">USD</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Monto ({selectedCurrency})
              </label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Fecha</label>
              <input
                type="date"
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Descripción</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={255}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Categoría</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            >
              <option value="">Sin categoría</option>
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <CategoryBudgetSemaphore
            type={type}
            categoryId={categoryId}
            categories={categories}
            transactions={transactions}
            currency={selectedCurrency}
            draftAmount={Number(amount) || 0}
            occurredAt={occurredAt}
            excludeTransactionId={transaction.id}
          />

          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Guardar cambios
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}