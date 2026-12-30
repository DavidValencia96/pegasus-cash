export interface ApiResponse<T> {
  ok: boolean;
  status?: number;
  data?: T;
  user?: T;
  message?: string;
  error?: string;
  requestId?: string;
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

interface CacheEntry {
  expiresAt: number;
  response: ApiResponse<unknown>;
}

const READ_CACHE_TTL_MS = 20_000;
const readCache = new Map<string, CacheEntry>();

function extractRequestId(res: Response, payload: Record<string, unknown>): string | undefined {
  const headerId =
    res.headers.get("x-request-id") ??
    res.headers.get("x-correlation-id") ??
    res.headers.get("request-id");
  if (headerId && headerId.trim()) return headerId.trim();

  const bodyId =
    typeof payload.requestId === "string"
      ? payload.requestId
      : typeof payload.request_id === "string"
        ? payload.request_id
        : undefined;
  return bodyId && bodyId.trim() ? bodyId.trim() : undefined;
}

export function invalidateApiCache(prefix?: string): void {
  if (!prefix) {
    readCache.clear();
    return;
  }
  for (const key of readCache.keys()) {
    if (key.includes(prefix)) {
      readCache.delete(key);
    }
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  allowRefreshRetry = true
): Promise<ApiResponse<T>> {
  const method = (options.method ?? "GET").toUpperCase();
  const isRead = method === "GET";
  const skipCache = options.cache === "no-store";
  const url = buildUrl(path);
  const cacheKey = `${method}:${url}`;

  if (isRead && !skipCache && !path.includes("/api/auth/")) {
    const cached = readCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.response as ApiResponse<T>;
    }
    if (cached) {
      readCache.delete(cacheKey);
    }
  }

  try {
    const hasBody = options.body !== undefined && options.body !== null;
    const headers = new Headers(options.headers ?? {});

    if (hasBody && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const res = await fetch(url, {
      ...options,
      credentials: "include",
      headers
    });

    const rawPayload = (await res.json().catch(() => ({
      ok: false,
      error: "Respuesta inválida del servidor"
    }))) as ApiResponse<T> & Record<string, unknown>;

    const requestId = extractRequestId(res, rawPayload);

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
        error: rawPayload.error ?? "No se pudo completar la operación",
        requestId
      };
    }

    const normalized: ApiResponse<T> = {
      ...rawPayload,
      status: res.status,
      requestId
    };

    if (isRead && !skipCache && !path.includes("/api/auth/")) {
      readCache.set(cacheKey, {
        expiresAt: Date.now() + READ_CACHE_TTL_MS,
        response: normalized as ApiResponse<unknown>
      });
    } else if (method === "POST" || method === "PATCH" || method === "PUT" || method === "DELETE") {
      invalidateApiCache("/api/");
    }

    return normalized;
  } catch {
    return {
      ok: false,
      error: "No hay conexión con el servidor"
    };
  }
}