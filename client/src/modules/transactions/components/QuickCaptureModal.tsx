import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowDownCircle, ArrowUpCircle, Loader2, Plus, X } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import type { Category } from "../../categories/types";
import type { Transaction, TransactionType } from "../types";
import type { CurrencyCode, QuickCapturePrefs } from "../hooks/useQuickCapturePrefs";

interface QuickCaptureModalProps {
  isOpen: boolean;
  categories: Category[];
  defaultCurrency: CurrencyCode;
  prefs: QuickCapturePrefs;
  onClose: () => void;
  onSaved: (tx: Transaction, nextPrefs: QuickCapturePrefs) => void;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function resolveCategoryForType(
  categories: Category[],
  prefs: QuickCapturePrefs,
  txType: TransactionType
): string {
  const candidate =
    txType === "ingreso"
      ? (prefs.lastIncomeCategoryId ?? (prefs.lastType === "ingreso" ? prefs.lastCategoryId : null))
      : (prefs.lastExpenseCategoryId ?? (prefs.lastType === "gasto" ? prefs.lastCategoryId : null));

  if (!candidate) return "";
  return categories.some((c) => c.id === candidate && c.type === txType) ? candidate : "";
}

interface QuickCaptureModalContentProps {
  categories: Category[];
  defaultCurrency: CurrencyCode;
  prefs: QuickCapturePrefs;
  onClose: () => void;
  onSaved: (tx: Transaction, nextPrefs: QuickCapturePrefs) => void;
}

function QuickCaptureModalContent({
  categories,
  defaultCurrency,
  prefs,
  onClose,
  onSaved
}: QuickCaptureModalContentProps) {
  const amountInputRef = useRef<HTMLInputElement | null>(null);

  const [type, setType] = useState<TransactionType>(prefs.lastType);
  const [currency, setCurrency] = useState<CurrencyCode>(prefs.lastCurrency || defaultCurrency);
  const [expenseCategoryId, setExpenseCategoryId] = useState<string>(() =>
    resolveCategoryForType(categories, prefs, "gasto")
  );
  const [incomeCategoryId, setIncomeCategoryId] = useState<string>(() =>
    resolveCategoryForType(categories, prefs, "ingreso")
  );
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [occurredAt, setOccurredAt] = useState(todayIso);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const categoryId = type === "ingreso" ? incomeCategoryId : expenseCategoryId;

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      amountInputRef.current?.focus();
    }, 20);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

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

    const trimmedDescription = description.trim();
    const finalDescription =
      trimmedDescription.length >= 2
        ? trimmedDescription
        : type === "ingreso"
          ? "Ingreso rápido"
          : "Gasto rápido";

    setSubmitting(true);
    const res = await apiRequest<Transaction>("/api/transactions", {
      method: "POST",
      body: JSON.stringify({
        type,
        amount: numericAmount,
        currency,
        description: finalDescription,
        categoryId: categoryId || null,
        occurredAt
      })
    });
    setSubmitting(false);

    if (!res.ok || !res.data) {
      setError(res.error ?? "No se pudo registrar el movimiento.");
      return;
    }

    const nextExpenseCat = expenseCategoryId || null;
    const nextIncomeCat = incomeCategoryId || null;
    const nextPrefs: QuickCapturePrefs = {
      lastType: type,
      lastCategoryId: categoryId || null,
      lastExpenseCategoryId: nextExpenseCat,
      lastIncomeCategoryId: nextIncomeCat,
      lastCurrency: currency
    };

    onSaved(res.data, nextPrefs);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-3 sm:p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-capture-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="quick-capture-title" className="text-base font-bold text-slate-900">
              Captura rápida
            </h2>
            <p className="text-xs text-slate-500">
              Atajo:{" "}
              <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px]">
                Alt + N
              </kbd>{" "}
              · Esc para cerrar
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar captura rápida"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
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

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {(["COP", "USD"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                    currency === code
                      ? "bg-white text-teal-800 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Monto</label>
            <div className="flex items-center rounded-xl border border-slate-300 bg-white px-3 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/20">
              <span className="mr-2 text-xs font-semibold text-slate-500">{currency}</span>
              <input
                ref={amountInputRef}
                type="number"
                required
                min="1"
                step="0.01"
                placeholder="35000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full py-2.5 text-base font-semibold tabular-nums text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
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

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Fecha</label>
              <input
                type="date"
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Nota o concepto (opcional)
            </label>
            <input
              type="text"
              maxLength={255}
              placeholder="Ej. Café, gasolina, pago cliente"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          {error && <p className="text-xs font-medium text-red-600">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Guardar rápido
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function QuickCaptureModal({ isOpen, ...rest }: QuickCaptureModalProps) {
  if (!isOpen) return null;
  return <QuickCaptureModalContent {...rest} />;
}