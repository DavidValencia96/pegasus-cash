export interface Debt {
  id: string;
  category_id: string | null;
  category_name: string | null;
  category_icon: string | null;
  category_color: string | null;
  creditor: string;
  total_amount: string;
  paid_amount: string;
  due_date: string | null;
  status: "pendiente" | "parcial" | "pagada";
  notes: string | null;
  created_at: string;
}