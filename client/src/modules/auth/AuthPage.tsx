import { useState } from "react";
import { Wallet } from "lucide-react";
import { LoginForm } from "./components/LoginForm";
import { RegisterForm } from "./components/RegisterForm";
import { VerifyOtpForm } from "./components/VerifyOtpForm";

type AuthView = "login" | "register" | "verify";

export function AuthPage() {
  const [view, setView] = useState<AuthView>("login");
  const [pendingEmail, setPendingEmail] = useState("");

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8">
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-teal-700 text-white flex items-center justify-center mb-3">
            <Wallet className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Pegasus-Cash</h1>
          <p className="text-sm text-slate-500">
            {view === "login" && "Ingresa a tu panel financiero"}
            {view === "register" && "Crea tu cuenta segura"}
            {view === "verify" && "Verifica tu correo electrónico"}
          </p>
        </div>

        {view === "login" && (
          <LoginForm onSwitchToRegister={() => setView("register")} />
        )}

        {view === "register" && (
          <RegisterForm
            onSwitchToLogin={() => setView("login")}
            onRegistered={(email) => {
              setPendingEmail(email);
              setView("verify");
            }}
          />
        )}

        {view === "verify" && (
          <VerifyOtpForm
            email={pendingEmail}
            onVerified={() => setView("login")}
          />
        )}
      </div>
    </div>
  );
}