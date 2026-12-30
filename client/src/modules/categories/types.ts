export type CategoryType = "gasto" | "ingreso" | "deuda";
export type CategoryFilterType = "todas" | CategoryType;

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  monthly_limit: string | number | null;
  created_at: string;
}

export interface CategoryPayload {
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  monthlyLimit: number | null;
}