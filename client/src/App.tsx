import { useState } from "react";
import { Menu } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AuthPage } from "./modules/auth/AuthPage";
import { Sidebar, type NavTab } from "./components/Sidebar";
import { CategoriesPage } from "./modules/categories/CategoriesPage";
import { TransactionsPage } from "./modules/transactions/TransactionsPage";

function AppShell() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>("transactions");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user) return <AuthPage />;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 flex items-center lg:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-lg"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="ml-2 font-bold text-slate-900">Pegasus-Cash</span>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          {activeTab === "categories" && <CategoriesPage />}
          {activeTab === "transactions" && <TransactionsPage />}
          {activeTab === "dashboard" && (
            <p className="text-slate-600">Siguiente paso: Resumen y gráficas.</p>
          )}
          {activeTab === "debts" && (
            <p className="text-slate-600">Siguiente paso: Deudas.</p>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}