import { ArrowDownLeft, ArrowUpRight, Wallet, CreditCard } from "lucide-react";

interface SummaryCardsProps {
  totalIncome: number;
  totalExpenses: number;
  totalPendingDebt: number;
  currency?: "COP" | "USD";
}

function formatMoney(amount: number, currency: "COP" | "USD") {
  const formatted = new Intl.NumberFormat(currency === "COP" ? "es-CO" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "COP" ? 0 : 2
  }).format(amount);
  return formatted.replace(/\u00a0/g, " ");
}

export function SummaryCards({
  totalIncome,
  totalExpenses,
  totalPendingDebt,
  currency = "COP"
}: SummaryCardsProps) {
  const balance = totalIncome - totalExpenses;
  const savingsRate =
    totalIncome > 0 ? Math.max(((totalIncome - totalExpenses) / totalIncome) * 100, -100) : 0;
  const debtLoad = totalIncome > 0 ? (totalPendingDebt / totalIncome) * 100 : 0;

  const cards = [
    {
      label: "Ingresos totales",
      value: totalIncome,
      subtext:
        totalIncome > 0
          ? `Tasa de ahorro: ${savingsRate.toFixed(1)}%`
          : "Sin ingresos en el período",
      badge: "Flujo",
      badgeClass: "bg-emerald-50 text-emerald-700",
      icon: ArrowDownLeft,
      color: "text-emerald-700",
      bg: "bg-emerald-50"
    },
    {
      label: "Gastos totales",
      value: totalExpenses,
      subtext:
        totalIncome > 0
          ? `${((totalExpenses / totalIncome) * 100).toFixed(1)}% de tus ingresos`
          : "Sin base de ingresos",
      badge: "Egresos",
      badgeClass: "bg-rose-50 text-rose-700",
      icon: ArrowUpRight,
      color: "text-rose-700",
      bg: "bg-rose-50"
    },
    {
      label: "Balance neto",
      value: balance,
      subtext: balance >= 0 ? "Superávit en el período" : "Déficit en el período",
      badge: balance >= 0 ? "Saludable" : "Alerta",
      badgeClass: balance >= 0 ? "bg-teal-50 text-teal-700" : "bg-rose-50 text-rose-700",
      icon: Wallet,
      color: balance >= 0 ? "text-teal-700" : "text-rose-700",
      bg: balance >= 0 ? "bg-teal-50" : "bg-rose-50"
    },
    {
      label: "Deuda pendiente",
      value: totalPendingDebt,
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
                    className={`break-words text-base font-bold tabular-nums leading-tight sm:text-lg ${card.color}`}
                  >
                    {formatMoney(card.value, currency)}
                  </p>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${card.badgeClass}`}
              >
                {card.badge}
              </span>
            </div>
            <p className="mt-2.5 text-xs text-slate-500 tabular-nums">{card.subtext}</p>
          </div>
        );
      })}
    </div>
  );
}