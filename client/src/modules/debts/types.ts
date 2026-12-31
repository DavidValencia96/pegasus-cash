export type DebtStatus = "pendiente" | "parcial" | "pagada";
export type DebtFilterStatus = "todas" | DebtStatus;
export type DebtSortBy = "due_date" | "snowball" | "highest_balance";
export type DebtCurrency = "COP" | "USD";

export interface Debt {
  id: string;
  category_id: string | null;
  category_name: string | null;
  category_icon: string | null;
  category_color: string | null;
  creditor: string;
  currency?: DebtCurrency;
  total_amount: string;
  paid_amount: string;
  due_date: string | null;
  term_months?: number | null;
  status: DebtStatus;
  notes: string | null;
  created_at: string;
}

export interface DebtPayment {
  id: string;
  debt_id: string;
  user_id: string;
  amount: string;
  currency: DebtCurrency;
  recorded_as_expense: number;
  transaction_id: string | null;
  note: string | null;
  paid_at: string;
  created_at: string;
}