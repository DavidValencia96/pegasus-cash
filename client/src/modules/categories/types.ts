export interface Category {
  id: string;
  name: string;
  type: "gasto" | "ingreso" | "deuda";
  icon: string;
  color: string;
  monthly_limit: string | null;
  created_at: string;
}