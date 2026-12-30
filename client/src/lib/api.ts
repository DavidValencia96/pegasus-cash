export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  user?: T;
  message?: string;
  error?: string;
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
  options: RequestInit = {}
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

    if (!res.ok) {
      return {
        ok: false,
        error: payload.error ?? "No se pudo completar la operación"
      };
    }

    return payload;
  } catch {
    return {
      ok: false,
      error: "No hay conexión con el servidor"
    };
  }
}