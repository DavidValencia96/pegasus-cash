export interface Transaction {
  id: string;
  category_id: string | null;
  category_name: string | null;
  category_icon: string | null;
  category_color: string | null;
  type: "gasto" | "ingreso";
  amount: string;
  description: string;
  occurred_at: string;
  origin: "web" | "whatsapp";
  created_at: string;
}