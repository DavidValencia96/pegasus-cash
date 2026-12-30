import { useMemo, useState, type FormEvent } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BookmarkPlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Undo2
} from "lucide-react";
import { apiRequest } from "../../../lib/api";
import { useAuth } from "../../../context/AuthContext";
import type { Category } from "../../categories/types";
import type { Transaction, TransactionType } from "../types";
import type { CurrencyCode, QuickCapturePrefs } from "../hooks/useQuickCapturePrefs";
import { useCustomAutocompleteRules } from "../hooks/useCustomAutocompleteRules";
import {
  useDescriptionAutocomplete,
  type DescriptionSuggestion
} from "../hooks/useDescriptionAutocomplete";
import { CategoryBudgetSemaphore } from "./CategoryBudgetSemaphore";

interface TransactionFormProps {
  categories: Category[];
  transactions?: Transaction[];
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

interface AppliedSnapshot {
  type: TransactionType;
  currency: CurrencyCode;
  expenseCategoryId: string;
  incomeCategoryId: string;
}

export function TransactionForm({
  categories,
  transactions = [],
  currency = "COP",
  prefs,
  onPrefsChange,
  onCreated
}: TransactionFormProps) {
  const { user } = useAuth();
  const { rules: customRules, addRule, removeRule } = useCustomAutocompleteRules(user?.id);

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
  const [ruleFeedback, setRuleFeedback] = useState("");
  const [showRulesPanel, setShowRulesPanel] = useState(false);
  const [newRuleKeyword, setNewRuleKeyword] = useState("");
  const [loading, setLoading] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<AppliedSnapshot | null>(null);

  const categoryId = type === "ingreso" ? incomeCategoryId : expenseCategoryId;
  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );
  const filteredCategories = categories.filter((c) => c.type === type);

  const suggestions = useDescriptionAutocomplete({
    query: description,
    transactions,
    categories,
    customRules,
    fallbackCurrency: selectedCurrency
  });

  function handleChangeCategory(nextId: string) {
    if (type === "ingreso") setIncomeCategoryId(nextId);
    else setExpenseCategoryId(nextId);
  }

  function applySuggestion(suggestion: DescriptionSuggestion) {
    setUndoSnapshot({
      type,
      currency: selectedCurrency,
      expenseCategoryId,
      incomeCategoryId
    });
    setDescription(suggestion.label);
    setType(suggestion.type);
    setSelectedCurrency(suggestion.currency);
    if (suggestion.categoryId) {
      if (suggestion.type === "ingreso") setIncomeCategoryId(suggestion.categoryId);
      else setExpenseCategoryId(suggestion.categoryId);
    }
  }

  function handleUndoSuggestion() {
    if (!undoSnapshot) return;
    setType(undoSnapshot.type);
    setSelectedCurrency(undoSnapshot.currency);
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
      currency: selectedCurrency,
      categoryId: categoryId || null
    });
    if (!ok) {
      setRuleFeedback("Escribe al menos 2 caracteres para guardar la regla.");
      return;
    }
    setNewRuleKeyword("");
    setRuleFeedback(`Regla guardada para "${keywordSource.toLowerCase()}".`);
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

    onPrefsChange?.({
      lastType: type,
      lastCategoryId: categoryId || null,
      lastExpenseCategoryId: expenseCategoryId || null,
      lastIncomeCategoryId: incomeCategoryId || null,
      lastCurrency: selectedCurrency
    });

    onCreated(res.data);
    setAmount("");
    setDescription("");
    setUndoSnapshot(null);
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowRulesPanel((prev) => !prev);
              setRuleFeedback("");
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-teal-700" />
            Reglas ({customRules.length})
          </button>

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
          <div className="mb-1 flex items-center justify-between gap-2">
            <label className="block text-xs font-medium text-slate-600">Descripción</label>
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
          </div>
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

      <CategoryBudgetSemaphore
        type={type}
        categoryId={categoryId}
        categories={categories}
        transactions={transactions}
        currency={selectedCurrency}
        draftAmount={Number(amount) || 0}
        occurredAt={occurredAt}
      />

      {suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-400">Sugerencias:</span>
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
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder={`Palabra clave (ej. netflix, usa ${type}/${selectedCurrency})`}
              value={newRuleKeyword}
              onChange={(e) => setNewRuleKeyword(e.target.value)}
              className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCreateRule}
              className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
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
                    {rule.categoryId ? ` · ${categoryNameMap.get(rule.categoryId) ?? ""}` : ""})
                  </span>
                  <button
                    type="button"
                    onClick={() => removeRule(rule.id)}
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
              Sin reglas guardadas. Se usará el tipo, moneda y categoría actuales del formulario.
            </p>
          )}
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
    </form>
  );
}