import { useMemo } from "react";
import type { Category } from "../../categories/types";
import type { CurrencyCode, Transaction, TransactionType } from "../types";

interface CategoryBudgetSemaphoreProps {
  type: TransactionType;
  categoryId: string;
  categories: Category[];
  transactions: Transaction[];
  currency: CurrencyCode;
  draftAmount?: number;
  occurredAt?: string;
  excludeTransactionId?: string;
}

function getMonthKey(value: string | undefined): string {
  if (value && /^\d{4}-\d{2}/.test(value)) {
    return value.slice(0, 7);
  }
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function getCategoryMonthlyLimit(category: Category): number {
  const rec = category as Category & {
    monthly_limit?: number | string | null;
    monthlyLimit?: number | string | null;
  };
  const raw = rec.monthly_limit ?? rec.monthlyLimit ?? 0;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function formatMoney(amount: number, currency: CurrencyCode): string {
  const formatted = new Intl.NumberFormat(currency === "COP" ? "es-CO" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "COP" ? 0 : 2
  }).format(amount);
  return formatted.replace(/\u00a0/g, " ");
}

export function CategoryBudgetSemaphore({
  type,
  categoryId,
  categories,
  transactions,
  currency,
  draftAmount = 0,
  occurredAt,
  excludeTransactionId
}: CategoryBudgetSemaphoreProps) {
  const data = useMemo(() => {
    if (type !== "gasto" || !categoryId) return null;

    const category = categories.find((c) => c.id === categoryId && c.type === "gasto");
    if (!category) return null;

    const limit = getCategoryMonthlyLimit(category);
    if (limit <= 0) return null;

    const targetMonth = getMonthKey(occurredAt);
    const spentInMonth = transactions.reduce((sum, tx) => {
      if (excludeTransactionId && tx.id === excludeTransactionId) return sum;
      if (tx.type !== "gasto") return sum;

      const txCurrency: CurrencyCode = tx.currency === "USD" ? "USD" : "COP";
      if (txCurrency !== currency) return sum;

      const matchesCategory =
        tx.category_id === category.id ||
        (!tx.category_id && tx.category_name && tx.category_name === category.name);
      if (!matchesCategory) return sum;

      if (getMonthKey(tx.occurred_at) !== targetMonth) return sum;

      return sum + (Number(tx.amount) || 0);
    }, 0);

    const safeDraft = Number.isFinite(draftAmount) && draftAmount > 0 ? draftAmount : 0;
    const projectedSpent = spentInMonth + safeDraft;
    const remaining = limit - projectedSpent;
    const ratio = (projectedSpent / limit) * 100;
    const rawPercent = Math.round(ratio);

    let tone: "ok" | "warn" | "over" = "ok";
    if (projectedSpent > limit) tone = "over";
    else if (ratio >= 80) tone = "warn";

    return {
      categoryName: category.name,
      limit,
      spentInMonth,
      projectedSpent,
      remaining,
      percentLabel: rawPercent > 999 ? ">999%" : `${rawPercent}%`,
      barWidth: Math.min(Math.max(ratio, 0), 100),
      tone,
      targetMonth
    };
  }, [
    type,
    categoryId,
    categories,
    transactions,
    currency,
    draftAmount,
    occurredAt,
    excludeTransactionId
  ]);

  if (!data) return null;

  const styles = {
    ok: {
      box: "border-emerald-200/80 bg-emerald-50/70 text-emerald-950",
      badge: "bg-emerald-100 text-emerald-800",
      bar: "bg-emerald-600",
      label: "Disponible"
    },
    warn: {
      box: "border-amber-200/90 bg-amber-50/80 text-amber-950",
      badge: "bg-amber-100 text-amber-800",
      bar: "bg-amber-500",
      label: "Cerca del tope"
    },
    over: {
      box: "border-rose-200/90 bg-rose-50/80 text-rose-950",
      badge: "bg-rose-100 text-rose-800",
      bar: "bg-rose-600",
      label: "Excede límite"
    }
  }[data.tone];

  return (
    <div className={`rounded-xl border px-3 py-2 text-xs ${styles.box}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${styles.badge}`}
          >
            {styles.label} · {data.percentLabel}
          </span>
          <span className="truncate font-medium">
            {data.categoryName} ({data.targetMonth} · {currency})
          </span>
        </div>

        <span className="shrink-0 font-semibold tabular-nums">
          {data.remaining >= 0
            ? `Quedan ${formatMoney(data.remaining, currency)}`
            : `Exceso ${formatMoney(Math.abs(data.remaining), currency)}`}
        </span>
      </div>

      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/80">
        <div
          className={`h-full rounded-full transition-all ${styles.bar}`}
          style={{ width: `${data.barWidth}%` }}
        />
      </div>

      <p className="mt-1 text-[11px] tabular-nums opacity-80">
        Usado: {formatMoney(data.spentInMonth, currency)}
        {draftAmount > 0 ? ` + este mov.: ${formatMoney(draftAmount, currency)}` : ""} de{" "}
        {formatMoney(data.limit, currency)}
      </p>
    </div>
  );
}