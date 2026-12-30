import { useState } from "react";
import type { UserProfile } from "../types";

interface Props {
  profile: UserProfile;
  onSave: (payload: {
    full_name: string;
    whatsapp_phone: string | null;
    currency: "COP" | "USD";
  }) => Promise<void>;
}

export function PersonalInfoCard({ profile, onSave }: Props) {
  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [whatsappPhone, setWhatsappPhone] = useState(profile.whatsapp_phone ?? "");
  const [currency, setCurrency] = useState<"COP" | "USD">(profile.currency || "COP");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const initials = (profile.full_name || profile.email || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const isLinked = Boolean(profile.whatsapp_verified) && Boolean(profile.whatsapp_phone);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      const normalizedPhone = whatsappPhone.replace(/[^\d]/g, "");
      await onSave({
        full_name: fullName.trim(),
        whatsapp_phone: normalizedPhone.length ? normalizedPhone : null,
        currency
      });
      setMessage("Cambios guardados.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron guardar los cambios");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Información Personal</h2>
          <p className="text-xs text-slate-500">Datos de cuenta, moneda y vinculación</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-sm font-semibold text-white">
            {initials}
          </div>
          <button
            type="button"
            disabled
            title="Próximamente"
            className="cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-400"
          >
            Editar foto · Próximamente
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Nombre completo
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            required
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Correo electrónico
          </label>
          <input
            type="email"
            value={profile.email}
            disabled
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-slate-600">Teléfono WhatsApp</label>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                isLinked
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {isLinked ? "Vinculado" : "Sin verificar"}
            </span>
          </div>
          <input
            type="tel"
            inputMode="numeric"
            value={whatsappPhone}
            onChange={(e) => setWhatsappPhone(e.target.value)}
            placeholder="573215845480"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Incluye código de país sin espacios ni símbolos (ej. 573215845480).
          </p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Moneda</label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as "COP" | "USD")}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          >
            <option value="COP">COP ($) - Peso Colombiano</option>
            <option value="USD">USD ($) - Dólar Estadounidense</option>
          </select>
          <p className="mt-1 text-[11px] text-slate-400">
            Moneda predeterminada en tus módulos.
          </p>
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-600">Rol</label>
          <input
            type="text"
            value={
              profile.role === "admin"
                ? "Administrador (admin)"
                : `Usuario (${profile.role})`
            }
            disabled
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
          />
        </div>
      </div>

      {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
      {message && <p className="mt-3 text-xs text-emerald-700">{message}</p>}

      <div className="mt-5 flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:opacity-60 sm:w-auto"
        >
          {saving ? "Guardando..." : "Guardar cambios"}
        </button>
      </div>
    </form>
  );
}