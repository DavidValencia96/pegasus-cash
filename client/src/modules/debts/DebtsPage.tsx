import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { apiRequest } from "../../lib/api";
import { DebtForm } from "./components/DebtForm";
import { DebtList } from "./components/DebtList";
import type { Debt } from "./types";

export function DebtsPage() {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const res = await apiRequest<Debt[]>("/api/debts");
      if (!active) return;
      if (res.ok && res.data) {
        setDebts(res.data);
      } else {
        setError(res.error ?? "No se pudieron cargar las deudas");
      }
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleDelete(id: string) {
    const res = await apiRequest(`/api/debts/${id}`, { method: "DELETE" });
    if (res.ok) {
      setDebts((prev) => prev.filter((item) => item.id !== id));
    }
  }

  async function handleAddPayment(debt: Debt, amount: number) {
    const newPaidAmount = Number(debt.paid_amount) + amount;
    const res = await apiRequest<Debt>(`/api/debts/${debt.id}`, {
      method: "PATCH",
      body: JSON.stringify({ paidAmount: newPaidAmount })
    });

    if (!res.ok || !res.data) {
      return { ok: false, error: res.error ?? "No se pudo registrar el abono" };
    }

    setDebts((prev) => prev.map((item) => (item.id === debt.id ? res.data! : item)));
    return { ok: true };
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Deudas</h1>
        <p className="text-sm text-slate-500">Haz seguimiento a tus saldos, abonos y fechas de vencimiento.</p>
      </div>

      <DebtForm onCreated={(created) => setDebts((prev) => [created, ...prev])} />

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-10 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : (
        <DebtList
          items={debts}
          onDelete={(id) => void handleDelete(id)}
          onAddPayment={handleAddPayment}
        />
      )}
    </div>
  );
}