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

interface CategorySlice {
  name: string;
  value: number;
  color: string;
}

interface ChartsSectionProps {
  totalIncome: number;
  totalExpenses: number;
  expensesByCategory: CategorySlice[];
}

export function ChartsSection({
  totalIncome,
  totalExpenses,
  expensesByCategory
}: ChartsSectionProps) {
  const flowData = [
    { name: "Ingresos", monto: totalIncome, fill: "#059669" },
    { name: "Gastos", monto: totalExpenses, fill: "#dc2626" }
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <h2 className="text-sm font-semibold text-slate-800 mb-4">Ingresos vs. Gastos</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={flowData}>
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(value) => `$${Number(value).toLocaleString("es-CO")}`}
              />
              <Bar dataKey="monto" radius={[6, 6, 0, 0]}>
                {flowData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <h2 className="text-sm font-semibold text-slate-800 mb-4">Gastos por categoría</h2>
        {expensesByCategory.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-sm text-slate-500">
            Aún no hay gastos registrados.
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
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {expensesByCategory.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => `$${Number(value).toLocaleString("es-CO")}`}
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