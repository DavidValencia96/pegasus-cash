import { useCallback, useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { apiRequest, invalidateApiCache } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { ErrorBanner } from "../../components/FeedbackStates";
import { LoginHistoryTable } from "./components/LoginHistoryTable";
import { PasswordCard } from "./components/PasswordCard";
import { PersonalInfoCard } from "./components/PersonalInfoCard";
import type { LoginHistoryItem, UserProfile } from "./types";

const PAGE_SIZE = 10;

interface LoginHistoryResponse {
  items: LoginHistoryItem[];
  hasMore: boolean;
}

function unwrapData<T>(res: {
  ok: boolean;
  data?: T;
  error?: string;
  requestId?: string;
} & Record<string, unknown>): T {
  if (!res.ok) {
    const err = new Error(res.error ?? "Error en la solicitud") as Error & {
      requestId?: string;
    };
    err.requestId = res.requestId;
    throw err;
  }
  if (res.data !== undefined) {
    return res.data;
  }
  return res as unknown as T;
}

export function ProfilePage() {
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [logins, setLogins] = useState<LoginHistoryItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | undefined>(undefined);

  const loadProfile = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) invalidateApiCache("/api/");
    setLoading(true);
    setError(null);
    setErrorRequestId(undefined);

    try {
      const [profileRes, historyRes] = await Promise.all([
        apiRequest<UserProfile>("/api/profile", {
          cache: forceRefresh ? "no-store" : "default"
        }),
        apiRequest<LoginHistoryResponse>(
          `/api/profile/logins?limit=${PAGE_SIZE}&offset=0`,
          { cache: forceRefresh ? "no-store" : "default" }
        )
      ]);

      const profileData = unwrapData<UserProfile>(profileRes as never);
      const historyData = unwrapData<LoginHistoryResponse>(historyRes as never);

      setProfile(profileData);
      setLogins(historyData.items ?? []);
      setHasMore(Boolean(historyData.hasMore));
    } catch (err: unknown) {
      const typedErr = err as Error & { requestId?: string };
      setError(typedErr.message || "No se pudo cargar el perfil");
      setErrorRequestId(typedErr.requestId);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      await loadProfile(false);
      if (!active) return;
    })();
    return () => {
      active = false;
    };
  }, [loadProfile]);

  const handleSaveProfile = async (payload: {
    full_name: string;
    whatsapp_phone: string | null;
    currency: "COP" | "USD";
  }) => {
    const res = await apiRequest<UserProfile>("/api/profile", {
      method: "PUT",
      body: JSON.stringify(payload)
    });
    const updated = unwrapData<UserProfile>(res as never);
    invalidateApiCache("/api/");
    setProfile(updated);
    await refreshUser();
  };

  const handleUpdatePassword = async (payload: {
    current_password: string;
    new_password: string;
    confirm_password: string;
  }) => {
    const res = await apiRequest<{ message?: string }>("/api/profile/password", {
      method: "PUT",
      body: JSON.stringify(payload)
    });
    unwrapData(res as never);
    invalidateApiCache("/api/");
  };

  const handleLoadMore = async () => {
    setLoadingMore(true);
    try {
      const res = await apiRequest<LoginHistoryResponse>(
        `/api/profile/logins?limit=${PAGE_SIZE}&offset=${logins.length}`
      );
      const historyData = unwrapData<LoginHistoryResponse>(res as never);
      setLogins((prev) => [...prev, ...(historyData.items ?? [])]);
      setHasMore(Boolean(historyData.hasMore));
    } finally {
      setLoadingMore(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-sm text-slate-500">Cargando perfil...</div>;
  }

  if (error || !profile) {
    return (
      <ErrorBanner
        message={error || "No se encontró el perfil del usuario."}
        requestId={errorRequestId}
        retrying={loading}
        onRetry={() => void loadProfile(true)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Mi Perfil</h1>
          <p className="text-sm text-slate-500">
            Administra tus datos personales, seguridad e historial de acceso
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              profile.is_email_verified
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            {profile.is_email_verified ? "Cuenta Verificada" : "Correo por verificar"}
          </span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              profile.whatsapp_verified
                ? "bg-slate-100 text-slate-700"
                : "bg-slate-50 text-slate-500"
            }`}
          >
            {profile.whatsapp_verified ? "WhatsApp Verificado" : "WhatsApp sin verificar"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PersonalInfoCard
            key={`${profile.id}-${profile.full_name ?? ""}-${profile.whatsapp_phone ?? ""}-${profile.currency}`}
            profile={profile}
            onSave={handleSaveProfile}
          />
        </div>
        <div>
          <PasswordCard onSubmit={handleUpdatePassword} />
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
        <p>
          El cierre remoto de otras sesiones (con <span className="font-mono">sid</span> y{" "}
          <span className="font-mono">last_seen_at</span>) aún no está expuesto en este perfil;
          por ahora puedes cambiar tu contraseña si necesitas invalidar accesos pendientes en el
          servidor.
        </p>
      </div>

      <LoginHistoryTable
        items={logins}
        hasMore={hasMore}
        loadingMore={loadingMore}
        onLoadMore={handleLoadMore}
      />
    </div>
  );
}