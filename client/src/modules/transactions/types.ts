export type TransactionType = "gasto" | "ingreso";
export type TransactionFilterType = "todos" | TransactionType;
export type PeriodFilter = "this_month" | "30d" | "all" | "custom";

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number | string;
  description: string;
  category_id?: string | null;
  category_name?: string | null;
  category_color?: string | null;
  occurred_at: string;
  created_at?: string;
}

export interface TransactionPayload {
  type: TransactionType;
  amount: number;
  description: string;
  categoryId: string | null;
  occurredAt?: string;
}


export interface DateRangeFilter {
  from: string; // YYYY-MM-DD
  to: string;   // YYYY-MM-DD
}