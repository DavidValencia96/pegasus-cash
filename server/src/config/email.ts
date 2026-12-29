import { Resend } from "resend";
import { env } from "./env.js";

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

interface SendOtpEmailParams {
  to: string;
  code: string;
  purpose: string;
}

export async function sendOtpEmail({ to, code, purpose }: SendOtpEmailParams): Promise<void> {
  if (!resend) {
    console.log(`[DEV EMAIL] Para: ${to} | Propósito: ${purpose} | Código OTP: ${code}`);
    return;
  }

  const { error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to,
    subject: `Tu código de seguridad Pegasus-Cash (${purpose})`,
    html: `
      <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 480px; margin: 0 auto;">
        <h2 style="color: #0f766e;">Pegasus-Cash</h2>
        <p>Tu código de verificación de un solo uso es:</p>
        <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; padding: 14px; background: #f1f5f9; text-align: center; border-radius: 8px;">
          ${code}
        </div>
        <p style="font-size: 13px; color: #64748b; margin-top: 16px;">
          Expira en 10 minutos. Si no solicitaste este código, ignora este correo.
        </p>
      </div>
    `
  });

  if (error) {
    console.error("Error de Resend:", error);
    throw new Error("No se pudo enviar el correo de verificación");
  }
}