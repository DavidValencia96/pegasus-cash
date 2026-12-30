import { ArrowDownLeft, ArrowUpRight, Wallet, CreditCard } from "lucide-react";
import { formatMoney } from "../../../lib/formatMoney";
import type { CurrencyCode } from "../../transactions/types";

export interface CurrencyTotals {
  income: number;
  expenses: number;
}

interface SummaryCardsProps {
  totalIncome: number;
  totalExpenses: number;
  totalPendingDebt: number;
  currency?: CurrencyCode;
  totalsByCurrency: Record<CurrencyCode, CurrencyTotals>;
  showSecondaryCurrency?: boolean;
}

export function SummaryCards({
  totalIncome,
  totalExpenses,
  totalPendingDebt,
  currency = "COP",
  totalsByCurrency,
  showSecondaryCurrency = true
}: SummaryCardsProps) {
  const secondaryCurrency: CurrencyCode = currency === "COP" ? "USD" : "COP";
  const balance = totalIncome - totalExpenses;
  const savingsRate =
    totalIncome > 0 ? Math.max(((totalIncome - totalExpenses) / totalIncome) * 100, -100) : 0;
  const debtLoad = totalIncome > 0 ? (totalPendingDebt / totalIncome) * 100 : 0;

  const secondaryIncome = totalsByCurrency[secondaryCurrency].income;
  const secondaryExpenses = totalsByCurrency[secondaryCurrency].expenses;
  const secondaryBalance = secondaryIncome - secondaryExpenses;

  const cards = [
    {
      label: "Ingresos totales",
      value: totalIncome,
      secondaryText: showSecondaryCurrency
        ? `${secondaryCurrency}: ${formatMoney(secondaryIncome, secondaryCurrency)}`
        : null,
      subtext:
        totalIncome > 0
          ? `Tasa de ahorro (${currency}): ${savingsRate.toFixed(1)}%`
          : `Sin ingresos en ${currency}`,
      badge: "Flujo",
      badgeClass: "bg-emerald-50 text-emerald-700",
      icon: ArrowDownLeft,
      color: "text-emerald-700",
      bg: "bg-emerald-50"
    },
    {
      label: "Gastos totales",
      value: totalExpenses,
      secondaryText: showSecondaryCurrency
        ? `${secondaryCurrency}: ${formatMoney(secondaryExpenses, secondaryCurrency)}`
        : null,
      subtext:
        totalIncome > 0
          ? `${((totalExpenses / totalIncome) * 100).toFixed(1)}% de tus ingresos (${currency})`
          : `Sin base en ${currency}`,
      badge: "Egresos",
      badgeClass: "bg-rose-50 text-rose-700",
      icon: ArrowUpRight,
      color: "text-rose-700",
      bg: "bg-rose-50"
    },
    {
      label: "Balance neto",
      value: balance,
      secondaryText: showSecondaryCurrency
        ? `${secondaryCurrency}: ${formatMoney(secondaryBalance, secondaryCurrency)}`
        : null,
      subtext: balance >= 0 ? `Superávit en ${currency}` : `Déficit en ${currency}`,
      badge: balance >= 0 ? "Saludable" : "Alerta",
      badgeClass: balance >= 0 ? "bg-teal-50 text-teal-700" : "bg-rose-50 text-rose-700",
      icon: Wallet,
      color: balance >= 0 ? "text-teal-700" : "text-rose-700",
      bg: "bg-teal-50"
    },
    {
      label: "Deuda pendiente",
      value: totalPendingDebt,
      secondaryText: "Saldo global (sin divisa)",
      subtext:
        totalIncome > 0
          ? `Carga vs. ingreso: ${debtLoad.toFixed(1)}%`
          : "Saldo restante activo",
      badge: totalPendingDebt === 0 ? "Libre" : "Activa",
      badgeClass:
        totalPendingDebt === 0
          ? "bg-emerald-50 text-emerald-700"
          : "bg-amber-50 text-amber-700",
      icon: CreditCard,
      color: "text-amber-700",
      bg: "bg-amber-50"
    }
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${card.bg} ${card.color}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-slate-500">{card.label}</p>
                  <p
                    className={`whitespace-nowrap text-base font-bold tabular-nums leading-tight sm:text-lg ${card.color}`}
                  >
                    {formatMoney(card.value, currency)}
                  </p>
                  {card.secondaryText && (
                    <p className="mt-0.5 truncate text-[11px] font-medium tabular-nums text-slate-400">
                      {card.secondaryText}
                    </p>
                  )}
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${card.badgeClass}`}
              >
                {card.badge}
              </span>
            </div>
            <p className="mt-2.5 text-xs tabular-nums text-slate-500">{card.subtext}</p>
          </div>
        );
      })}
    </div>
  );
}