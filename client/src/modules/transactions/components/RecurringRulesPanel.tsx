import { useMemo, useState, type FormEvent } from "react";
import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  PauseCircle,
  PlayCircle,
  Plus,
  Trash2
} from "lucide-react";
import type { Category } from "../../categories/types";
import type { CurrencyCode, Transaction, TransactionType } from "../types";
import {
  getExpectedOccurrencesInMonth,
  useRecurringRules,
  type RecurrenceFrequency
} from "../hooks/useRecurringRules";

interface RecurringRulesPanelProps {
  userId?: string | null;
  categories: Category[];
  currency: CurrencyCode;
  onCurrencyChange?: (nextCurrency: CurrencyCode) => void;
  currentMonthIncome: number;
  currentMonthExpenses: number;
  onTransactionCreated: (tx: Transaction) => void;
  onFeedback?: (message: string) => void;
}

function formatMoney(amount: number, currency: CurrencyCode): string {
  if (currency === "USD") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2
    }).format(amount);
  }
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0
  }).format(amount);
}

export function RecurringRulesPanel({
  userId,
  categories,
  currency,
  onCurrencyChange,
  currentMonthIncome,
  currentMonthExpenses,
  onTransactionCreated,
  onFeedback
}: RecurringRulesPanelProps) {
  const {
    rules,
    periodKey,
    applying,
    addRule,
    toggleRule,
    removeRule,
    getImpactForCurrency,
    applyPendingForCurrency
  } = useRecurringRules(userId);

  const [expanded, setExpanded] = useState(false);
  const [description, setDescription] = useState("");
  const [type, setType] = useState<TransactionType>("gasto");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState<RecurrenceFrequency>("mensual");
  const [dayOfMonth, setDayOfMonth] = useState("1");
  const [categoryId, setCategoryId] = useState("");
  const [error, setError] = useState("");

  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  const impact = useMemo(() => getImpactForCurrency(currency), [getImpactForCurrency, currency]);

  const projectedIncome = currentMonthIncome + impact.incomeTotal;
  const projectedExpenses = currentMonthExpenses + impact.expenseTotal;
  const projectedBalance = projectedIncome - projectedExpenses;

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError("");

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Ingresa un monto válido mayor a 0.");
      return;
    }

    const validCategory =
      categoryId && categories.some((c) => c.id === categoryId && c.type === type)
        ? categoryId
        : null;

    const ok = addRule({
      description,
      type,
      amount: numericAmount,
      currency,
      categoryId: validCategory,
      frequency,
      dayOfMonth: Number(dayOfMonth) || 1
    });

    if (!ok) {
      setError("Escribe una descripción de al menos 2 caracteres.");
      return;
    }

    setDescription("");
    setAmount("");
    setCategoryId("");
    onFeedback?.("Regla recurrente guardada.");
  }

  async function handleApplyPending() {
    setError("");
    const result = await applyPendingForCurrency(currency, onTransactionCreated);
    if (result.applied > 0) {
      onFeedback?.(
        `Se aplicaron ${result.applied} regla(s) recurrente(s) en ${currency} para ${periodKey}.`
      );
    }
    if (result.failed > 0) {
      setError(`No se pudieron aplicar ${result.failed} regla(s). Revisa la conexión.`);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 rounded-lg bg-teal-50 p-2 text-teal-700">
            <CalendarClock className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Pagos y movimientos recurrentes
              </h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {impact.activeCount} activas · {currency}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Impacto estimado mes ({periodKey}):{" "}
              <span className="font-medium text-rose-700">
                -{formatMoney(impact.expenseTotal, currency)}
              </span>{" "}
              ·{" "}
              <span className="font-medium text-emerald-700">
                +{formatMoney(impact.incomeTotal, currency)}
              </span>{" "}
              · Balance proyectado:{" "}
              <span className="font-semibold text-slate-800">
                {formatMoney(projectedBalance, currency)}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onCurrencyChange && (
            <div
              role="group"
              aria-label="Moneda de reglas recurrentes"
              className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
            >
              {(["COP", "USD"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onCurrencyChange(code)}
                  className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
                    currency === code
                      ? "bg-white text-teal-800 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          )}

          {impact.pendingCount > 0 && (
            <button
              type="button"
              disabled={applying}
              onClick={() => void handleApplyPending()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {applying ? "Aplicando..." : `Aplicar pendientes (${impact.pendingCount})`}
            </button>
          )}

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {expanded ? (
              <>
                Ocultar reglas <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Configurar <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
          <form onSubmit={handleCreate} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <input
              type="text"
              required
              minLength={2}
              placeholder="Concepto (ej. Arriendo, Netflix)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 sm:col-span-4"
            />
            <input
              type="number"
              required
              min="1"
              step="0.01"
              placeholder={`Monto (${currency})`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums text-slate-900 sm:col-span-2"
            />
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value as TransactionType);
                setCategoryId("");
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 sm:col-span-2"
            >
              <option value="gasto">Gasto</option>
              <option value="ingreso">Ingreso</option>
            </select>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as RecurrenceFrequency)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 sm:col-span-2"
            >
              <option value="mensual">Mensual</option>
              <option value="quincenal">Quincenal</option>
              <option value="semanal">Semanal</option>
            </select>
            <input
              type="number"
              min="1"
              max="28"
              value={dayOfMonth}
              onChange={(e) => setDayOfMonth(e.target.value)}
              aria-label="Día del mes"
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums text-slate-900 sm:col-span-1"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 sm:col-span-1"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>

            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 sm:col-span-4"
            >
              <option value="">Sin categoría</option>
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 sm:col-span-8 sm:self-center">
              Día 1–28 para fecha base del mes · Se guarda en {currency} · Sin conversión TRM.
            </p>
          </form>

          {error && <p className="text-xs text-rose-600">{error}</p>}

          {rules.length === 0 ? (
            <p className="text-xs text-slate-500">
              Aún no tienes reglas recurrentes. Agrega servicios, suscripciones o cuotas fijas.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-100">
              {rules.map((rule) => {
                const isApplied = rule.lastAppliedPeriod === periodKey;
                const occ = getExpectedOccurrencesInMonth(rule);
                return (
                  <div
                    key={rule.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-900">{rule.description}</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {rule.currency} · {rule.frequency} · día {rule.dayOfMonth}
                        </span>
                        {rule.categoryId && categoryNameMap.get(rule.categoryId) && (
                          <span className="text-[11px] text-slate-500">
                            · {categoryNameMap.get(rule.categoryId)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {rule.type === "ingreso" ? "+" : "-"}
                        {formatMoney(rule.amount, rule.currency)} por cuota ·{" "}
                        {rule.active
                          ? `Impacto mes: ${formatMoney(rule.amount * occ, rule.currency)}`
                          : "Pausada"}{" "}
                        · {isApplied ? `Aplicada en ${periodKey}` : `Pendiente en ${periodKey}`}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleRule(rule.id)}
                        aria-label={rule.active ? "Pausar regla" : "Activar regla"}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      >
                        {rule.active ? (
                          <PauseCircle className="h-4 w-4 text-amber-600" />
                        ) : (
                          <PlayCircle className="h-4 w-4 text-emerald-600" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeRule(rule.id)}
                        aria-label={`Eliminar regla ${rule.description}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}