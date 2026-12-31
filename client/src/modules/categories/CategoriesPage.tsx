import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { apiRequest } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { ConfirmDeleteModal } from "../../components/ConfirmDeleteModal";
import { CategoryForm } from "./components/CategoryForm";
import { CategoryFilters } from "./components/CategoryFilters";
import { CategoryList } from "./components/CategoryList";
import { CategoryEditModal } from "./components/CategoryEditModal";
import type { Category, CategoryFilterType } from "./types";

async function fetchCategoriesRequest(): Promise<{
  items: Category[];
  error: string;
}> {
  const res = await apiRequest<Category[]>("/api/categories", { cache: "no-store" });
  if (res.ok && res.data) {
    return { items: res.data, error: "" };
  }
  return {
    items: [],
    error: res.error ?? "No se pudieron cargar las categorías"
  };
}

export function CategoriesPage() {
  const { user } = useAuth();
  const currency: "COP" | "USD" =
    (user as { currency?: "COP" | "USD" } | null)?.currency === "USD" ? "USD" : "COP";

  const [categories, setCategories] = useState<Category[]>([]);
  const [filterType, setFilterType] = useState<CategoryFilterType>("todas");
  const [search, setSearch] = useState("");
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast("");
      toastTimerRef.current = null;
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchCategoriesRequest().then(({ items, error: loadError }) => {
      if (!active) return;
      setCategories(items);
      setError(loadError);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setError("");
    const { items, error: loadError } = await fetchCategoriesRequest();
    setCategories(items);
    setError(loadError);
    setLoading(false);
  }, []);

  async function confirmDeleteCategory() {
    if (!deletingCategory) return;
    setError("");
    setDeleting(true);
    const res = await apiRequest(`/api/categories/${deletingCategory.id}`, {
      method: "DELETE"
    });
    setDeleting(false);

    if (res.ok) {
      const deletedId = deletingCategory.id;
      setCategories((prev) => prev.filter((item) => item.id !== deletedId));
      setDeletingCategory(null);
      showToast("Categoría eliminada.");
    } else {
      setError(res.error ?? "No se pudo eliminar la categoría.");
      setDeletingCategory(null);
    }
  }

  const usedColors = useMemo(() => categories.map((cat) => cat.color), [categories]);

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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Categorías</h1>
          <p className="text-sm text-slate-500">Organiza tus ingresos, gastos y deudas.</p>
        </div>
        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Actualizar
        </button>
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
        existingColors={usedColors}
        onCreated={(created) => {
          setCategories((prev) => [created, ...prev]);
          showToast("Categoría creada.");
        }}
      />

      {toast && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
        >
          {toast}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="rounded-md border border-red-300 bg-white px-2.5 py-1 font-semibold text-red-700 hover:bg-red-100"
          >
            Reintentar
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-10 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : (
        <CategoryList
          items={visibleCategories}
          currency={currency}
          onEdit={(cat) => setEditingCategory(cat)}
          onDelete={(id) => {
            const target = categories.find((c) => c.id === id) ?? null;
            if (target) setDeletingCategory(target);
          }}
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

      <ConfirmDeleteModal
        isOpen={Boolean(deletingCategory)}
        title="Eliminar categoría"
        description="Esta acción eliminará la categoría de tu lista. Los movimientos existentes no se borrarán."
        itemLabel={deletingCategory?.name}
        loading={deleting}
        onClose={() => setDeletingCategory(null)}
        onConfirm={() => void confirmDeleteCategory()}
      />
    </div>
  );
}