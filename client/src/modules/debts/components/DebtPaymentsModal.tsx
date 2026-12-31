import { useEffect, useState } from "react";
import { X, Loader2, History, CheckCircle2, Receipt } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import type { Debt, DebtPayment } from "../types";

interface DebtPaymentsModalProps {
  debt: Debt;
  onClose: () => void;
}

function formatMoney(amount: number, currency: "COP" | "USD") {
  return new Intl.NumberFormat(currency === "COP" ? "es-CO" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "COP" ? 0 : 2
  }).format(amount);
}

function formatDateTime(raw: string, currency: "COP" | "USD") {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString(currency === "USD" ? "en-US" : "es-CO", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

export function DebtPaymentsModal({ debt, onClose }: DebtPaymentsModalProps) {
  const currency = debt.currency === "USD" ? "USD" : "COP";
  const total = Number(debt.total_amount) || 0;
  const paid = Number(debt.paid_amount) || 0;
  const pending = Math.max(total - paid, 0);

  const [payments, setPayments] = useState<DebtPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      setLoading(true);
      setError("");
      const res = await apiRequest<DebtPayment[]>(`/api/debts/${debt.id}/payments`, {
        cache: "no-store"
      });
      if (!active) return;
      if (res.ok && res.data) {
        setPayments(res.data);
      } else {
        setError(res.error ?? "No se pudo cargar el histórico de abonos.");
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [debt.id]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Histórico de abonos de ${debt.creditor}`}
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <History className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Histórico de abonos · {debt.creditor}
              </h3>
              <p className="text-xs text-slate-500">
                Moneda {currency} · Total {formatMoney(total, currency)} · Pagado{" "}
                {formatMoney(paid, currency)} · Resta {formatMoney(pending, currency)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar histórico"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto px-5 py-4">
          {loading ? (
            <div className="flex justify-center py-8 text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          ) : payments.length === 0 ? (
            <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
              Aún no hay abonos registrados en el historial detallado de esta deuda.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {payments.map((p) => {
                const pCurrency = p.currency === "USD" ? "USD" : "COP";
                return (
                  <li key={p.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-semibold text-slate-900 tabular-nums">
                        {formatMoney(Number(p.amount) || 0, pCurrency)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatDateTime(p.paid_at, pCurrency)}
                      </p>
                      {p.note && <p className="text-[11px] text-slate-600">{p.note}</p>}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {p.recorded_as_expense ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                          <Receipt className="h-3 w-3" />
                          En Movimientos
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          <CheckCircle2 className="h-3 w-3" />
                          Solo deuda
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-100 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}