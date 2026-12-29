import type { LoginHistoryItem } from "../types";

interface Props {
  items: LoginHistoryItem[];
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}

export function LoginHistoryTable({ items, hasMore, loadingMore, onLoadMore }: Props) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-slate-900">Historial de Accesos</h2>
        <p className="text-xs text-slate-500">Monitorea los últimos ingresos a tu cuenta para tu seguridad</p>
      </div>

      <div className="overflow-x-auto">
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
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                  Aún no hay registros de acceso.
                </td>
              </tr>
            ) : (
              items.map((row) => {
                const isOk = row.status === "Exitoso";
                return (
                  <tr key={row.id} className="text-slate-700">
                    <td className="py-3 pr-4 whitespace-nowrap text-xs">
                      {new Date(row.created_at).toLocaleString("es-CO")}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs">{row.ip_address}</td>
                    <td className="py-3 pr-4 text-xs">
                      {[row.location, row.device_info].filter(Boolean).join(" · ") || "No disponible"}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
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
                    <td className="py-3 text-xs text-slate-600">
                      {row.user_agent || "No disponible"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {hasMore && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loadingMore}
            className="rounded-lg border border-slate-300 px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {loadingMore ? "Cargando..." : "Ver más"}
          </button>
        </div>
      )}
    </div>
  );
}