import { useState } from "react";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Tags,
  CreditCard,
  ShieldCheck,
  LogOut,
  Wallet,
  X,
  ChevronRight
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export type NavTab = "dashboard" | "transactions" | "categories" | "debts" | "profile";

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isOpen: boolean;
  onClose: () => void;
}

const navItems: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Resumen", icon: LayoutDashboard },
  { id: "transactions", label: "Movimientos", icon: ArrowLeftRight },
  { id: "categories", label: "Categorías", icon: Tags },
  { id: "debts", label: "Deudas", icon: CreditCard },
  { id: "profile", label: "Perfil & Seguridad", icon: ShieldCheck }
];

function getInitials(fullName?: string, email?: string) {
  const source = (fullName || email || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function Sidebar({ activeTab, onSelectTab, isOpen, onClose }: SidebarProps) {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const initials = getInitials(user?.fullName, user?.email);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex h-dvh w-64 shrink-0 flex-col overflow-hidden border-r border-slate-200/90 bg-white transition-transform duration-200 lg:static lg:h-full ${
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs ring-1 ring-teal-800/15">
              <Wallet className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="block text-[15px] font-bold tracking-tight text-slate-900">
                Pegasus-Cash
              </span>
              <span className="block text-[10px] font-medium text-slate-400">
                Finanzas personales
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4 lg:overflow-y-hidden">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Menú
          </p>

          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onClose();
                }}
                className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition ${
                  active
                    ? "bg-teal-50/90 text-teal-900 ring-1 ring-teal-600/15"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                      active
                        ? "bg-teal-700 text-white shadow-2xs"
                        : "bg-slate-100/80 text-slate-500 group-hover:bg-slate-200/70 group-hover:text-slate-800"
                    }`}
                  >
                    <Icon className="h-[17px] w-[17px]" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>

                {active && (
                  <ChevronRight className="h-4 w-4 shrink-0 text-teal-700/80" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-slate-100 p-3.5">
          <button
            type="button"
            onClick={() => {
              onSelectTab("profile");
              onClose();
            }}
            className={`group flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${
              activeTab === "profile"
                ? "border-teal-200 bg-teal-50/60"
                : "border-slate-200/70 bg-slate-50/70 hover:border-slate-300 hover:bg-slate-100/70"
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white ring-2 ring-white">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-slate-900">
                {user?.fullName || "Usuario"}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {user?.email || "Sin correo"}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium text-rose-600 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" />
            {loggingOut ? "Cerrando sesión..." : "Cerrar sesión"}
          </button>
        </div>
      </aside>
    </>
  );
}