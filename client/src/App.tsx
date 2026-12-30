import { useEffect, useState } from "react";
import { Menu, Loader2 } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AuthPage } from "./modules/auth/AuthPage";
import { Sidebar, type NavTab } from "./components/Sidebar";
import { CategoriesPage } from "./modules/categories/CategoriesPage";
import { TransactionsPage } from "./modules/transactions/TransactionsPage";
import { DashboardPage } from "./modules/dashboard/DashboardPage";
import { DebtsPage } from "./modules/debts/DebtsPage";
import { ProfilePage } from "./modules/profile/ProfilePage";

const VALID_TABS: NavTab[] = ["dashboard", "transactions", "categories", "debts", "profile"];

function parseTabFromHash(): NavTab | null {
  if (typeof window === "undefined") return null;
  const raw = window.location.hash.replace(/^#\/?/, "").trim().toLowerCase();
  return VALID_TABS.includes(raw as NavTab) ? (raw as NavTab) : null;
}

function clearTransactionQueryParams(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  const filterKeys = ["type", "period", "from", "to"];
  let changed = false;
  for (const key of filterKeys) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  if (url.hash) {
    url.hash = "";
    changed = true;
  }
  if (changed) {
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }
}

function AppShell() {
  const { user, checkingSession } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickOpenSignal, setQuickOpenSignal] = useState(0);

  function handleSelectTab(nextTab: NavTab) {
    setActiveTab(nextTab);
    if (nextTab !== "transactions") {
      clearTransactionQueryParams();
    }
  }

  useEffect(() => {
    function onNavigateEvent(event: Event) {
      const customEvent = event as CustomEvent<{ tab?: NavTab }>;
      const nextTab = customEvent.detail?.tab;
      if (nextTab && VALID_TABS.includes(nextTab)) {
        handleSelectTab(nextTab);
      }
    }

    function onHashChange() {
      const hashTab = parseTabFromHash();
      if (hashTab) {
        handleSelectTab(hashTab);
      }
    }

    window.addEventListener("pegasus:navigate", onNavigateEvent);
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.removeEventListener("pegasus:navigate", onNavigateEvent);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  useEffect(() => {
    if (!user) return;

    function onKeyDown(e: KeyboardEvent) {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key.toLowerCase() !== "n") return;

      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (isTyping) return;

      e.preventDefault();
      if (activeTab !== "dashboard" && activeTab !== "transactions") {
        handleSelectTab("transactions");
      }
      setQuickOpenSignal((prev) => prev + 1);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [user, activeTab]);

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-teal-700">
        <Loader2 className="w-7 h-7 animate-spin" />
      </div>
    );
  }

  if (!user) return <AuthPage />;

  return (
    <div className="min-h-screen lg:h-dvh lg:overflow-hidden bg-slate-50 flex">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-y-auto">
        <header className="h-16 bg-white border-b border-slate-200 px-4 flex items-center shrink-0 lg:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-lg"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="ml-2 font-bold text-slate-900">Pegasus-Cash</span>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          {activeTab === "dashboard" && <DashboardPage quickOpenSignal={quickOpenSignal} />}
          {activeTab === "categories" && <CategoriesPage />}
          {activeTab === "transactions" && (
            <TransactionsPage
              quickOpenSignal={quickOpenSignal}
              onNavigateTab={handleSelectTab}
            />
          )}
          {activeTab === "debts" && <DebtsPage />}
          {activeTab === "profile" && <ProfilePage />}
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