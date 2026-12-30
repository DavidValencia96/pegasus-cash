import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode
} from "react";
import { apiRequest, setUnauthorizedHandler } from "../lib/api";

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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const clearClientSession = useCallback(() => {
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
    await apiRequest("/api/auth/logout", { method: "POST" });
    setUser(null);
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