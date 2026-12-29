import { ArrowDownLeft, ArrowUpRight, Wallet, CreditCard } from "lucide-react";

interface SummaryCardsProps {
  totalIncome: number;
  totalExpenses: number;
  totalPendingDebt: number;
}

export function SummaryCards({
  totalIncome,
  totalExpenses,
  totalPendingDebt
}: SummaryCardsProps) {
  const balance = totalIncome - totalExpenses;

  const cards = [
    {
      label: "Ingresos totales",
      value: totalIncome,
      icon: ArrowDownLeft,
      color: "text-emerald-700",
      bg: "bg-emerald-50"
    },
    {
      label: "Gastos totales",
      value: totalExpenses,
      icon: ArrowUpRight,
      color: "text-red-700",
      bg: "bg-red-50"
    },
    {
      label: "Balance neto",
      value: balance,
      icon: Wallet,
      color: balance >= 0 ? "text-teal-700" : "text-red-700",
      bg: balance >= 0 ? "bg-teal-50" : "bg-red-50"
    },
    {
      label: "Deuda pendiente",
      value: totalPendingDebt,
      icon: CreditCard,
      color: "text-amber-700",
      bg: "bg-amber-50"
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-4"
          >
            <div className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${card.bg} ${card.color}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 truncate">{card.label}</p>
              <p className={`text-lg font-bold truncate ${card.color}`}>
                ${card.value.toLocaleString("es-CO")}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}