interface TransactionFiltersProps {
  typeFilter: "todos" | "gasto" | "ingreso";
  onChangeType: (value: "todos" | "gasto" | "ingreso") => void;
}

export function TransactionFilters({ typeFilter, onChangeType }: TransactionFiltersProps) {
  const options: { value: "todos" | "gasto" | "ingreso"; label: string }[] = [
    { value: "todos", label: "Todos" },
    { value: "ingreso", label: "Ingresos" },
    { value: "gasto", label: "Gastos" }
  ];

  return (
    <div className="flex flex-wrap items-center gap-2">
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChangeType(opt.value)}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition ${
            typeFilter === opt.value
              ? "bg-teal-700 text-white border-teal-700"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}