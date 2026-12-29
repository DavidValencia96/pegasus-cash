import { useState, type FormEvent } from "react";
import { ShieldCheck, Loader2 } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";

interface VerifyOtpFormProps {
  email: string;
  onVerified: () => void;
}

export function VerifyOtpForm({ email, onVerified }: VerifyOtpFormProps) {
  const { verifyEmail } = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = await verifyEmail(email, code);
    setLoading(false);
    if (res.ok) {
      onVerified();
    } else {
      setError(res.error ?? "Código inválido o expirado");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm text-slate-600 text-center">
        Enviamos un código de 6 dígitos a <strong className="text-slate-800">{email}</strong>.
      </p>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Código OTP</label>
        <div className="relative">
          <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            placeholder="000000"
            className="w-full pl-9 pr-3 py-2 text-center tracking-widest text-lg font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded-lg">{error}</p>}

      <button
        type="submit"
        disabled={loading || code.length !== 6}
        className="w-full bg-teal-700 hover:bg-teal-800 text-white font-medium py-2.5 rounded-lg flex items-center justify-center gap-2 transition disabled:opacity-60"
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
        Verificar correo
      </button>
    </form>
  );
}