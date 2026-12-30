import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";

export interface CategorySlice {
  name: string;
  value: number;
  color: string;
}

interface ChartsSectionProps {
  totalIncome: number;
  totalExpenses: number;
  expensesByCategory: CategorySlice[];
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

function formatAxisCompact(value: number, currency: "COP" | "USD") {
  const abs = Math.abs(value);
  if (currency === "COP") {
    if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
    if (abs >= 1_000) return `${Math.round(value / 1_000)}k`;
    return String(Math.round(value));
  }
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(value);
}

export function ChartsSection({
  totalIncome,
  totalExpenses,
  expensesByCategory,
  currency = "COP"
}: ChartsSectionProps) {
  const flowData = [
    { name: "Ingresos", monto: totalIncome, fill: "#059669" },
    { name: "Gastos", monto: totalExpenses, fill: "#e11d48" }
  ];

  const totalExpenseSlices = expensesByCategory.reduce((sum, s) => sum + s.value, 0);
  const categoryCount = expensesByCategory.length;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">Ingresos vs. Gastos</h2>
            <p className="text-xs text-slate-500">Comparativa directa del período activo</p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
            Dif: {formatMoney(totalIncome - totalExpenses, currency)}
          </span>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={flowData}>
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis
                width={56}
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => formatAxisCompact(Number(v), currency)}
              />
              <Tooltip formatter={(value) => formatMoney(Number(value), currency)} />
              <Bar dataKey="monto" radius={[6, 6, 0, 0]}>
                {flowData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">Gastos por categoría</h2>
            <p className="text-xs text-slate-500">Distribución porcentual del gasto</p>
          </div>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {categoryCount} {categoryCount === 1 ? "categoría" : "categorías"}
          </span>
        </div>
        {categoryCount === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-500">
            Aún no hay gastos registrados en este período.
          </div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={expensesByCategory}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="48%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {expensesByCategory.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => {
                    const num = Number(value);
                    const pct =
                      totalExpenseSlices > 0
                        ? ` (${((num / totalExpenseSlices) * 100).toFixed(1)}%)`
                        : "";
                    return `${formatMoney(num, currency)}${pct}`;
                  }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}