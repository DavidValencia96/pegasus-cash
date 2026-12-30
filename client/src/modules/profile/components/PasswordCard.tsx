import { useState } from "react";

interface Props {
  onSubmit: (payload: {
    current_password: string;
    new_password: string;
    confirm_password: string;
  }) => Promise<void>;
}

export function PasswordCard({ onSubmit }: Props) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showSecrets, setShowSecrets] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const checks = {
    length: newPassword.length >= 8,
    upper: /[A-Z]/.test(newPassword),
    number: /[0-9]/.test(newPassword)
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      await onSubmit({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess("Contraseña actualizada.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar la contraseña");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Seguridad &amp; Contraseña</h2>
          <p className="text-xs text-slate-500">Actualizar contraseña</p>
        </div>
        <button
          type="button"
          onClick={() => setShowSecrets((s) => !s)}
          className="mt-0.5 shrink-0 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
        >
          {showSecrets ? "Ocultar" : "Mostrar"}
        </button>
      </div>

      <div className="space-y-3">
        <input
          type={showSecrets ? "text" : "password"}
          autoComplete="current-password"
          placeholder="Contraseña actual"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-700/15"
          required
        />
        <input
          type={showSecrets ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Nueva contraseña"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-700/15"
          required
        />
        <input
          type={showSecrets ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Confirmar nueva contraseña"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-700/15"
          required
        />
      </div>

      <ul className="mt-3 space-y-1 text-xs">
        <li className={checks.length ? "text-emerald-700" : "text-slate-600"}>
          {checks.length ? "✓" : "•"} Mínimo 8 caracteres
        </li>
        <li className={checks.upper ? "text-emerald-700" : "text-slate-600"}>
          {checks.upper ? "✓" : "•"} Una mayúscula
        </li>
        <li className={checks.number ? "text-emerald-700" : "text-slate-600"}>
          {checks.number ? "✓" : "•"} Un número
        </li>
      </ul>

      {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
      {success && <p className="mt-3 text-xs text-emerald-700">{success}</p>}

      <button
        type="submit"
        disabled={loading}
        className="mt-4 w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
      >
        {loading ? "Actualizando..." : "Actualizar contraseña"}
      </button>
    </form>
  );
}