import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import type { LoginHistoryItem } from "../types";

interface Props {
  items: LoginHistoryItem[];
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}

const PAGE_SIZE = 10;

function formatUserAgent(ua?: string | null): string {
  if (!ua) return "No disponible";

  const os = /Windows/i.test(ua)
    ? "Windows"
    : /Mac OS X|Macintosh/i.test(ua)
      ? "macOS"
      : /Android/i.test(ua)
        ? "Android"
        : /iPhone|iPad|iPod/i.test(ua)
          ? "iOS"
          : /Linux/i.test(ua)
            ? "Linux"
            : null;

  const edgeMatch = /Edg\/(\d+)/i.exec(ua);
  const chromeMatch = /Chrome\/(\d+)/i.exec(ua);
  const firefoxMatch = /Firefox\/(\d+)/i.exec(ua);
  const safariMatch = /Version\/(\d+).*Safari/i.exec(ua);

  const browser = edgeMatch
    ? `Edge ${edgeMatch[1]}`
    : chromeMatch
      ? `Chrome ${chromeMatch[1]}`
      : firefoxMatch
        ? `Firefox ${firefoxMatch[1]}`
        : safariMatch
          ? `Safari ${safariMatch[1]}`
          : null;

  if (browser && os) return `${browser} · ${os}`;
  if (browser) return browser;
  if (os) return os;
  return ua;
}

export function LoginHistoryTable({
  items,
  hasMore,
  loadingMore,
  onLoadMore
}: Props) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return items.slice(start, start + PAGE_SIZE);
  }, [items, currentPage]);

  const startIndex = items.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(currentPage * PAGE_SIZE, items.length);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Historial de Accesos</h2>
          <p className="text-xs text-slate-500">
            Monitorea los últimos ingresos a tu cuenta para tu seguridad
          </p>
        </div>

        {items.length > 0 && (
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium tabular-nums text-slate-600">
            {items.length} {items.length === 1 ? "registro" : "registros"}
          </span>
        )}
      </div>

      {/* Vista móvil en tarjetas */}
      <div className="space-y-3 md:hidden">
        {paginatedItems.length === 0 ? (
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-6 text-center text-xs text-slate-500">
            Aún no hay registros de acceso.
          </div>
        ) : (
          paginatedItems.map((row) => {
            const isOk = row.status === "Exitoso";
            const summary = formatUserAgent(row.user_agent);
            const locationDevice =
              [row.location, row.device_info].filter(Boolean).join(" · ") ||
              "No disponible";

            return (
              <div
                key={row.id}
                className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium tabular-nums text-slate-900">
                    {new Date(row.created_at).toLocaleString("es-CO")}
                  </span>
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      isOk
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {isOk ? "Exitoso" : "Intento fallido"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                  <span className="font-mono text-[11px] text-slate-500">
                    {row.ip_address}
                  </span>
                  <span className="truncate">{locationDevice}</span>
                </div>
                <p
                  title={row.user_agent || undefined}
                  className="truncate text-[11px] text-slate-500"
                >
                  {summary}
                </p>
              </div>
            );
          })
        )}
      </div>

      {/* Vista escritorio en tabla */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
              <th className="py-2.5 pr-4">Fecha y hora</th>
              <th className="py-2.5 pr-4">Dirección IP</th>
              <th className="py-2.5 pr-4">Ubicación / Dispositivo</th>
              <th className="py-2.5 pr-4">Estado</th>
              <th className="py-2.5">Navegador</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedItems.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                  Aún no hay registros de acceso.
                </td>
              </tr>
            ) : (
              paginatedItems.map((row) => {
                const isOk = row.status === "Exitoso";
                const summary = formatUserAgent(row.user_agent);
                return (
                  <tr key={row.id} className="text-slate-700 hover:bg-slate-50/70">
                    <td className="whitespace-nowrap py-3 pr-4 text-xs tabular-nums">
                      {new Date(row.created_at).toLocaleString("es-CO")}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 font-mono text-xs text-slate-600">
                      {row.ip_address}
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      {[row.location, row.device_info].filter(Boolean).join(" · ") ||
                        "No disponible"}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          isOk
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {isOk ? "Exitoso" : "Intento fallido"}
                      </span>
                    </td>
                    <td
                      title={row.user_agent || undefined}
                      className="max-w-xs truncate py-3 text-xs text-slate-600"
                    >
                      {summary}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {items.length > 0 && (
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <span className="tabular-nums">
            Mostrando {startIndex}–{endIndex} de {items.length} cargados
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            {totalPages > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setPage((prev) => Math.max(1, Math.min(prev, totalPages) - 1))
                  }
                  disabled={currentPage <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Anterior
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setPage(pageNum)}
                    className={`h-8 min-w-8 rounded-lg px-2 font-medium tabular-nums transition ${
                      currentPage === pageNum
                        ? "bg-teal-700 text-white"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setPage((prev) => Math.min(totalPages, Math.min(prev, totalPages) + 1))
                  }
                  disabled={currentPage >= totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Siguiente
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            {hasMore && (
              <button
                type="button"
                onClick={onLoadMore}
                disabled={loadingMore}
                className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {loadingMore ? "Cargando..." : "Ver más"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}