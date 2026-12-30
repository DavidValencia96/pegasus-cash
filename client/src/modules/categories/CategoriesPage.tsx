import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { apiRequest } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { CategoryForm } from "./components/CategoryForm";
import { CategoryFilters } from "./components/CategoryFilters";
import { CategoryList } from "./components/CategoryList";
import { CategoryEditModal } from "./components/CategoryEditModal";
import type { Category, CategoryFilterType } from "./types";

export function CategoriesPage() {
  const { user } = useAuth();
  const currency: "COP" | "USD" =
    (user as { currency?: "COP" | "USD" } | null)?.currency === "USD" ? "USD" : "COP";

  const [categories, setCategories] = useState<Category[]>([]);
  const [filterType, setFilterType] = useState<CategoryFilterType>("todas");
  const [search, setSearch] = useState("");
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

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

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2800);
  }

  async function handleDelete(id: string) {
    setError("");
    const res = await apiRequest(`/api/categories/${id}`, { method: "DELETE" });
    if (res.ok) {
      setCategories((prev) => prev.filter((item) => item.id !== id));
      showToast("Categoría eliminada.");
    } else {
      setError(res.error ?? "No se pudo eliminar la categoría.");
    }
  }

  const visibleCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter((cat) => {
      if (filterType !== "todas" && cat.type !== filterType) return false;
      if (q && !cat.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [categories, filterType, search]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Categorías</h1>
        <p className="text-sm text-slate-500">Organiza tus ingresos, gastos y deudas.</p>
      </div>

      <CategoryFilters
        categories={categories}
        filterType={filterType}
        onChangeType={setFilterType}
        search={search}
        onChangeSearch={setSearch}
        currency={currency}
      />

      <CategoryForm
        currency={currency}
        onCreated={(created) => {
          setCategories((prev) => [created, ...prev]);
          showToast("Categoría creada.");
        }}
      />

      {toast && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          {toast}
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-10 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : (
        <CategoryList
          items={visibleCategories}
          currency={currency}
          onEdit={(cat) => setEditingCategory(cat)}
          onDelete={(id) => void handleDelete(id)}
        />
      )}

      {editingCategory && (
        <CategoryEditModal
          category={editingCategory}
          currency={currency}
          onClose={() => setEditingCategory(null)}
          onSaved={(updated) => {
            setCategories((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
            showToast("Categoría actualizada.");
          }}
        />
      )}
    </div>
  );
}