import { env } from "./env.js";

interface SendOtpEmailParams {
  to: string;
  code: string;
  purpose: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildOtpHtml(code: string, purpose: string, appName: string): string {
  const safeCode = escapeHtml(code);
  const safePurpose = escapeHtml(purpose);
  const safeApp = escapeHtml(appName);

  return `
    <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 480px; margin: 0 auto;">
      <h2 style="color: #0f766e;">${safeApp}</h2>
      <p>Tu código de verificación de un solo uso (${safePurpose}) es:</p>
      <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; padding: 14px; background: #f1f5f9; text-align: center; border-radius: 8px;">
        ${safeCode}
      </div>
      <p style="font-size: 13px; color: #64748b; margin-top: 16px;">
        Expira en 10 minutos. Si no solicitaste este código, ignora este correo.
      </p>
    </div>
  `;
}

export async function sendOtpEmail({ to, code, purpose }: SendOtpEmailParams): Promise<void> {
  const apiKey = env.BREVO_API_KEY;
  const senderEmail = env.BREVO_SENDER_EMAIL;
  const senderName = env.BREVO_SENDER_NAME;

  if (!apiKey || !senderEmail) {
    if (env.NODE_ENV !== "production") {
      console.log(`[DEV EMAIL] Para: ${to} | Propósito: ${purpose} | Código OTP: ${code}`);
    }
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      signal: controller.signal,
      headers: {
        accept: "application/json",
        "api-key": apiKey,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: to }],
        subject: `Tu código de seguridad ${senderName} (${purpose})`,
        htmlContent: buildOtpHtml(code, purpose, senderName),
        textContent: `Tu código de seguridad ${senderName} (${purpose}) es: ${code}. Expira en 10 minutos.`
      })
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      console.error("[BREVO] Error HTTP:", response.status, errorText);
      throw new Error("No se pudo enviar el correo de verificación");
    }
  } catch (error) {
    if (error instanceof Error && error.message === "No se pudo enviar el correo de verificación") {
      throw error;
    }
    console.error("[BREVO] Error de red:", error instanceof Error ? error.message : String(error));
    throw new Error("No se pudo enviar el correo de verificación");
  } finally {
    clearTimeout(timeout);
  }
}