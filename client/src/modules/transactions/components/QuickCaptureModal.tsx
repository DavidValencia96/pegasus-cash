import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BookmarkPlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Undo2,
  X
} from "lucide-react";
import { apiRequest } from "../../../lib/api";
import { getLocalTimeZone, todayIsoInTimeZone } from "../../../lib/date";
import { useAuth } from "../../../context/AuthContext";
import { ConfirmDeleteModal } from "../../../components/ConfirmDeleteModal";
import type { Category } from "../../categories/types";
import type { Transaction, TransactionType } from "../types";
import type { CurrencyCode, QuickCapturePrefs } from "../hooks/useQuickCapturePrefs";
import {
  useCustomAutocompleteRules,
  type CustomAutocompleteRule
} from "../hooks/useCustomAutocompleteRules";
import {
  useDescriptionAutocomplete,
  type DescriptionSuggestion
} from "../hooks/useDescriptionAutocomplete";
import { CategoryBudgetSemaphore } from "./CategoryBudgetSemaphore";

interface QuickCaptureModalProps {
  isOpen: boolean;
  categories: Category[];
  transactions?: Transaction[];
  defaultCurrency: CurrencyCode;
  prefs: QuickCapturePrefs;
  onClose: () => void;
  onSaved: (tx: Transaction, nextPrefs: QuickCapturePrefs) => void;
}

interface QuickCaptureModalContentProps {
  categories: Category[];
  transactions: Transaction[];
  defaultCurrency: CurrencyCode;
  prefs: QuickCapturePrefs;
  onClose: () => void;
  onSaved: (tx: Transaction, nextPrefs: QuickCapturePrefs) => void;
}

interface AppliedSnapshot {
  type: TransactionType;
  currency: CurrencyCode;
  expenseCategoryId: string;
  incomeCategoryId: string;
}

function QuickCaptureModalContent({
  categories,
  transactions,
  defaultCurrency,
  prefs,
  onClose,
  onSaved
}: QuickCaptureModalContentProps) {
  const { user } = useAuth();
  const { rules: customRules, addRule, removeRule } = useCustomAutocompleteRules(user?.id);
  const amountInputRef = useRef<HTMLInputElement | null>(null);
  const timeZone = useMemo(() => getLocalTimeZone(), []);
  const todayIso = () => todayIsoInTimeZone(timeZone);

  const [type, setType] = useState<TransactionType>(prefs.lastType);
  const [currency, setCurrency] = useState<CurrencyCode>(prefs.lastCurrency || defaultCurrency);
  const [expenseCategoryId, setExpenseCategoryId] = useState<string>("");
  const [incomeCategoryId, setIncomeCategoryId] = useState<string>("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [occurredAt, setOccurredAt] = useState(todayIso);
  const [error, setError] = useState("");
  const [ruleFeedback, setRuleFeedback] = useState("");
  const [showRulesPanel, setShowRulesPanel] = useState(false);
  const [newRuleKeyword, setNewRuleKeyword] = useState("");
  const [deletingRule, setDeletingRule] = useState<CustomAutocompleteRule | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<AppliedSnapshot | null>(null);

  const categoryId = type === "ingreso" ? incomeCategoryId : expenseCategoryId;
  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  const suggestions = useDescriptionAutocomplete({
    query: description,
    transactions,
    categories,
    customRules,
    fallbackCurrency: currency
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      amountInputRef.current?.focus();
    }, 20);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !deletingRule) {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deletingRule, onClose]);

  function handleChangeCategory(nextId: string) {
    if (type === "ingreso") setIncomeCategoryId(nextId);
    else setExpenseCategoryId(nextId);
  }

  function applySuggestion(suggestion: DescriptionSuggestion) {
    setUndoSnapshot({
      type,
      currency,
      expenseCategoryId,
      incomeCategoryId
    });
    setDescription(suggestion.label);
    setType(suggestion.type);
    setCurrency(suggestion.currency);
    if (suggestion.categoryId) {
      if (suggestion.type === "ingreso") setIncomeCategoryId(suggestion.categoryId);
      else setExpenseCategoryId(suggestion.categoryId);
    }
  }

  function handleUndoSuggestion() {
    if (!undoSnapshot) return;
    setType(undoSnapshot.type);
    setCurrency(undoSnapshot.currency);
    setExpenseCategoryId(undoSnapshot.expenseCategoryId);
    setIncomeCategoryId(undoSnapshot.incomeCategoryId);
    setUndoSnapshot(null);
  }

  function handleCreateRule() {
    const keywordSource = (newRuleKeyword || description).trim();
    const ok = addRule({
      keyword: keywordSource,
      label: description.trim() || keywordSource,
      type,
      currency,
      categoryId: categoryId || null
    });
    if (!ok) {
      setRuleFeedback("Escribe al menos 2 caracteres para guardar la regla.");
      return;
    }
    setNewRuleKeyword("");
    setRuleFeedback(`Regla guardada para "${keywordSource.toLowerCase()}".`);
  }

  function confirmDeleteRule() {
    if (!deletingRule) return;
    const removedKeyword = deletingRule.keyword;
    removeRule(deletingRule.id);
    setDeletingRule(null);
    setRuleFeedback(`Regla "${removedKeyword}" eliminada.`);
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

    const nextPrefs: QuickCapturePrefs = {
      lastType: type,
      lastCategoryId: categoryId || null,
      lastExpenseCategoryId:
        type === "gasto" ? categoryId || null : prefs.lastExpenseCategoryId,
      lastIncomeCategoryId:
        type === "ingreso" ? categoryId || null : prefs.lastIncomeCategoryId,
      lastCurrency: currency
    };

    setAmount("");
    setDescription("");
    setExpenseCategoryId("");
    setIncomeCategoryId("");
    setOccurredAt(todayIso());
    setUndoSnapshot(null);
    onSaved(res.data, nextPrefs);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-3 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-capture-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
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

          <CategoryBudgetSemaphore
            type={type}
            categoryId={categoryId}
            categories={categories}
            transactions={transactions}
            currency={currency}
            draftAmount={Number(amount) || 0}
            occurredAt={occurredAt}
          />

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="block text-xs font-medium text-slate-600">
                Nota o concepto (opcional)
              </label>
              <div className="flex items-center gap-2">
                {undoSnapshot && (
                  <button
                    type="button"
                    onClick={handleUndoSuggestion}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:underline"
                  >
                    <Undo2 className="h-3 w-3" />
                    Deshacer
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowRulesPanel((prev) => !prev);
                    setRuleFeedback("");
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-teal-800"
                >
                  <BookmarkPlus className="h-3 w-3" />
                  Reglas ({customRules.length})
                </button>
              </div>
            </div>

            <input
              type="text"
              maxLength={255}
              placeholder="Ej. Café, gasolina, pago cliente"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />

            {suggestions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {suggestions.map((sug) => (
                  <button
                    key={sug.id}
                    type="button"
                    onClick={() => applySuggestion(sug)}
                    className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-[11px] font-medium text-teal-900 transition hover:bg-teal-100"
                  >
                    <Sparkles className="h-3 w-3 text-teal-700" />
                    <span>{sug.label}</span>
                    <span className="text-[10px] text-teal-700">
                      · {sug.type === "ingreso" ? "Ingreso" : "Gasto"} · {sug.currency}
                      {sug.categoryName ? ` · ${sug.categoryName}` : ""}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {showRulesPanel && (
              <div className="mt-2.5 space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder={`Palabra clave (ej. netflix, usa ${type}/${currency})`}
                    value={newRuleKeyword}
                    onChange={(e) => setNewRuleKeyword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCreateRule}
                    className="shrink-0 rounded-lg bg-teal-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800"
                  >
                    Guardar regla
                  </button>
                </div>
                {ruleFeedback && <p className="text-[11px] text-teal-800">{ruleFeedback}</p>}

                {customRules.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {customRules.map((rule) => (
                      <span
                        key={rule.id}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700"
                      >
                        <strong className="font-semibold">{rule.keyword}</strong>
                        <span className="text-slate-400">
                          ({rule.type === "ingreso" ? "Ing" : "Gas"} · {rule.currency}
                          {rule.categoryId
                            ? ` · ${categoryNameMap.get(rule.categoryId) ?? ""}`
                            : ""}
                          )
                        </span>
                        <button
                          type="button"
                          onClick={() => setDeletingRule(rule)}
                          aria-label={`Eliminar regla ${rule.keyword}`}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Sin reglas guardadas. Usa el tipo, moneda y categoría actuales para crear una.
                  </p>
                )}
              </div>
            )}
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

      <ConfirmDeleteModal
        isOpen={Boolean(deletingRule)}
        title="Eliminar regla de autocompletado"
        description="Esta acción eliminará la palabra clave sugerida de tu captura rápida."
        itemLabel={deletingRule?.keyword}
        onClose={() => setDeletingRule(null)}
        onConfirm={confirmDeleteRule}
      />
    </div>
  );
}

export function QuickCaptureModal({ isOpen, transactions = [], ...rest }: QuickCaptureModalProps) {
  if (!isOpen) return null;
  return <QuickCaptureModalContent transactions={transactions} {...rest} />;
}