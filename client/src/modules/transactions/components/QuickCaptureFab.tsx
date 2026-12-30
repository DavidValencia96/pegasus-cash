import { Plus } from "lucide-react";

interface QuickCaptureFabProps {
  onClick: () => void;
  label?: string;
}

export function QuickCaptureFab({
  onClick,
  label = "Captura rápida (Alt + N)"
}: QuickCaptureFabProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="fixed bottom-5 right-5 z-40 inline-flex h-13 items-center gap-2 rounded-full bg-teal-700 px-4 text-sm font-semibold text-white shadow-lg transition hover:bg-teal-800 focus:outline-none focus:ring-4 focus:ring-teal-600/30"
    >
      <Plus className="h-5 w-5" />
      <span className="hidden sm:inline">Registro rápido</span>
    </button>
  );
}