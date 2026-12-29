import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { apiRequest } from "../../lib/api";
import { CategoryForm } from "./components/CategoryForm";
import { CategoryList } from "./components/CategoryList";
import type { Category } from "./types";

export function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const res = await apiRequest<Category[]>("/api/categories");
      if (!active) return;
      if (res.ok && res.data) {
        setCategories(res.data);
      } else {
        setError(res.error ?? "No se pudieron cargar las categorías");
      }
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleDelete(id: string) {
    const res = await apiRequest(`/api/categories/${id}`, { method: "DELETE" });
    if (res.ok) {
      setCategories((prev) => prev.filter((item) => item.id !== id));
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Categorías</h1>
        <p className="text-sm text-slate-500">Organiza tus ingresos, gastos y deudas.</p>
      </div>

      <CategoryForm
        onCreated={(created) => setCategories((prev) => [created, ...prev])}
      />

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-10 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : (
        <CategoryList items={categories} onDelete={(id) => void handleDelete(id)} />
      )}
    </div>
  );
}