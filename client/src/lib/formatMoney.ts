import type { CurrencyCode } from "../modules/transactions/types";

export function formatMoney(amount: number | string, currency: CurrencyCode): string {
  const numeric = Number(amount);
  const safeAmount = Number.isFinite(numeric) ? numeric : 0;
  const formatted = new Intl.NumberFormat(currency === "COP" ? "es-CO" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "COP" ? 0 : 2
  }).format(safeAmount);
  return formatted.replace(/\u00a0/g, " ");
}