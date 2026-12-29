export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  user?: T;
  message?: string;
  error?: string;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  try {
    const res = await fetch(path, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers ?? {})
      }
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