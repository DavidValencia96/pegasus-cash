export interface ApiResponse<T> {
  ok: boolean;
  status?: number;
  data?: T;
  user?: T;
  message?: string;
  error?: string;
}

type UnauthorizedHandler = () => void;

let onUnauthorized: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorized = handler;
}

const API_BASE_URL = (import.meta.env.VITE_API_URL ?? "").trim().replace(/\/+$/, "");

function buildUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  if (!API_BASE_URL) {
    return normalizedPath;
  }
  return `${API_BASE_URL}${normalizedPath}`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  allowRefreshRetry = true
): Promise<ApiResponse<T>> {
  try {
    const hasBody = options.body !== undefined && options.body !== null;
    const headers = new Headers(options.headers ?? {});

    if (hasBody && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const res = await fetch(buildUrl(path), {
      ...options,
      credentials: "include",
      headers
    });

    const payload = (await res.json().catch(() => ({
      ok: false,
      error: "Respuesta inválida del servidor"
    }))) as ApiResponse<T>;

    if (res.status === 401 && allowRefreshRetry && !path.includes("/api/auth/")) {
      const refreshRes = await fetch(buildUrl("/api/auth/refresh"), {
        method: "POST",
        credentials: "include"
      });
      if (refreshRes.ok) {
        return apiRequest<T>(path, options, false);
      }
      onUnauthorized?.();
    }

    if (!res.ok) {
      if (res.status === 401 && path !== "/api/auth/me") {
        onUnauthorized?.();
      }
      return {
        ok: false,
        status: res.status,
        error: payload.error ?? "No se pudo completar la operación"
      };
    }

    return {
      ...payload,
      status: res.status
    };
  } catch {
    return {
      ok: false,
      error: "No hay conexión con el servidor"
    };
  }
}