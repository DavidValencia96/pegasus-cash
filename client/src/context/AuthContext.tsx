import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode
} from "react";
import { apiRequest, invalidateApiCache, setUnauthorizedHandler } from "../lib/api";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: "user" | "admin";
}

interface AuthContextValue {
  user: AuthUser | null;
  checkingSession: boolean;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  register: (fullName: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  verifyEmail: (email: string, code: string) => Promise<{ ok: boolean; error?: string }>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function clearBrowserAppCaches(): Promise<void> {
  invalidateApiCache("/api/");
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.clear();
  } catch {
    // Ignorar restricciones de almacenamiento en contextos privados
  }

  try {
    for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
      const key = window.localStorage.key(i);
      if (key && (key.startsWith("pegasus_") || key.includes("cache") || key.includes("prefs"))) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Ignorar restricciones de almacenamiento en contextos privados
  }

  try {
    if ("caches" in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } catch {
    // Ignorar si Cache Storage no está disponible
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const clearClientSession = useCallback(() => {
    invalidateApiCache("/api/");
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearClientSession();
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [clearClientSession]);

  const refreshUser = useCallback(async () => {
    const res = await apiRequest<AuthUser>("/api/auth/me");
    if (res.ok && res.user) {
      setUser(res.user);
    } else if (res.ok && res.data) {
      setUser(res.data);
    } else if (res.status === 401) {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const res = await apiRequest<AuthUser>("/api/auth/me");
      if (!active) return;
      if (res.ok && res.user) {
        setUser(res.user);
      } else if (res.ok && res.data) {
        setUser(res.data);
      } else {
        setUser(null);
      }
      setCheckingSession(false);
    }
    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<AuthUser>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    if (res.ok && res.user) {
      invalidateApiCache("/api/");
      setUser(res.user);
      return { ok: true };
    }
    return { ok: false, error: res.error ?? "Error al iniciar sesión" };
  }, []);

  const register = useCallback(async (fullName: string, email: string, password: string) => {
    const res = await apiRequest("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ fullName, email, password })
    });
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  }, []);

  const verifyEmail = useCallback(async (email: string, code: string) => {
    const res = await apiRequest("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ email, code })
    });
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } finally {
      await clearBrowserAppCaches();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, checkingSession, login, register, verifyEmail, refreshUser, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}