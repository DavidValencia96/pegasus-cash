import { useState, type ReactNode } from "react";
import { AlertTriangle, ChevronDown, Inbox, RefreshCw } from "lucide-react";

interface ErrorBannerProps {
  message: string;
  requestId?: string;
  onRetry?: () => void;
  retrying?: boolean;
}

export function ErrorBanner({
  message,
  requestId,
  onRetry,
  retrying = false
}: ErrorBannerProps) {
  const [showSupport, setShowSupport] = useState(false);

  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-sm text-rose-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            <p className="font-medium">{message}</p>
            {requestId && (
              <button
                type="button"
                onClick={() => setShowSupport((prev) => !prev)}
                className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 underline-offset-2 hover:underline"
              >
                Detalle para soporte
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${showSupport ? "rotate-180" : ""}`}
                />
              </button>
            )}
          </div>
        </div>

        {onRetry && (
          <button
            type="button"
            disabled={retrying}
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-100/60 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${retrying ? "animate-spin" : ""}`} />
            Reintentar
          </button>
        )}
      </div>

      {requestId && showSupport && (
        <div className="mt-2 rounded-lg border border-rose-200/80 bg-white/80 px-3 py-1.5 font-mono text-[11px] text-slate-700">
          requestId: {requestId}
        </div>
      )}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-800">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function TransactionsSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="h-24 rounded-xl border border-slate-200 bg-white p-4">
            <div className="h-3 w-28 rounded bg-slate-200" />
            <div className="mt-4 h-6 w-36 rounded bg-slate-200" />
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="h-14 border-b border-slate-100 bg-slate-50" />
        <div className="divide-y divide-slate-100 p-4">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center justify-between py-3">
              <div className="h-4 w-44 rounded bg-slate-200" />
              <div className="h-4 w-24 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}