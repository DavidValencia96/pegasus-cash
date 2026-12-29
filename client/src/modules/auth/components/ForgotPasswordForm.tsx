import { useState, type FormEvent } from "react";
import { Mail, KeyRound, Lock, ArrowLeft, Loader2, CheckCircle2 } from "lucide-react";
import { apiRequest } from "../../../lib/api";

interface ForgotPasswordFormProps {
  onBackToLogin: () => void;
}

export function ForgotPasswordForm({ onBackToLogin }: ForgotPasswordFormProps) {
  const [step, setStep] = useState<"email" | "reset" | "done">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRequestOtp(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const res = await apiRequest("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email: email.trim().toLowerCase() })
    });

    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? "No se pudo enviar el código. Intenta de nuevo.");
      return;
    }

    setStep("reset");
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const res = await apiRequest("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        code: code.trim(),
        newPassword
      })
    });

    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? "Código inválido o expirado.");
      return;
    }

    setStep("done");
  }

  if (step === "done") {
    return (
      <div className="space-y-4 text-center py-2">
        <div className="mx-auto w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900">Contraseña actualizada</h2>
          <p className="text-sm text-slate-500 mt-1">
            Ya puedes iniciar sesión con tu nueva contraseña.
          </p>
        </div>
        <button
          onClick={onBackToLogin}
          className="w-full bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium py-2.5 rounded-lg transition"
        >
          Volver al inicio de sesión
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBackToLogin}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Volver al inicio de sesión
      </button>

      <div>
        <h2 className="text-lg font-bold text-slate-900">Recuperar contraseña</h2>
        <p className="text-sm text-slate-500">
          {step === "email"
            ? "Ingresa tu correo y te enviaremos un código de 6 dígitos."
            : `Ingresa el código que enviamos a ${email} y tu nueva contraseña.`}
        </p>
      </div>

      {step === "email" ? (
        <form onSubmit={handleRequestOtp} className="space-y-3">
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              placeholder="Correo electrónico"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium py-2.5 rounded-lg flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Enviar código
          </button>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} className="space-y-3">
          <div className="relative">
            <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              maxLength={6}
              pattern="\d{6}"
              placeholder="Código OTP (6 dígitos)"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Nueva contraseña (mínimo 8 caracteres)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium py-2.5 rounded-lg flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Actualizar contraseña
          </button>
        </form>
      )}
    </div>
  );
}