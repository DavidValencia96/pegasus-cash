import crypto from "node:crypto";
import type { RowDataPacket } from "mysql2";
import { pool } from "../../config/db.js";
import { env } from "../../config/env.js";

interface UserRow extends RowDataPacket {
  id: string;
  full_name: string;
  currency: string;
}

interface DebtRow extends RowDataPacket {
  id: string;
  creditor: string;
  total_amount: number;
  paid_amount: number;
  status: "pendiente" | "parcial" | "pagada";
}

type WhatsappAction =
  | { kind: "transaction"; type: "gasto" | "ingreso"; amount: number; description: string }
  | { kind: "new_debt"; amount: number; creditor: string }
  | { kind: "debt_payment"; amount: number; creditor: string };

function normalizeAmount(raw: string): number | null {
  const normalized = raw.replace(/\./g, "").replace(",", ".");
  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000_000) return null;
  return amount;
}

function normalizeCurrency(raw: string | undefined): "COP" | "USD" {
  return raw === "USD" ? "USD" : "COP";
}

export function parseWhatsappCommand(text: string): WhatsappAction | null {
  const clean = text.trim();
  const match = clean.match(/^(gasto|ingreso|tarjeta|tc|deuda|abono)\s+([\d.,]+)\s+(.+)$/i);
  if (!match) return null;

  const command = match[1].toLowerCase();
  const amount = normalizeAmount(match[2]);
  if (!amount) return null;

  const detail = match[3].trim().slice(0, 120);
  if (!detail) return null;

  if (command === "ingreso") {
    return { kind: "transaction", type: "ingreso", amount, description: detail };
  }

  if (command === "gasto") {
    return { kind: "transaction", type: "gasto", amount, description: detail };
  }

  if (command === "tarjeta" || command === "tc") {
    return {
      kind: "transaction",
      type: "gasto",
      amount,
      description: `[Tarjeta] ${detail}`
    };
  }

  if (command === "deuda") {
    return { kind: "new_debt", amount, creditor: detail };
  }

  return { kind: "debt_payment", amount, creditor: detail };
}

export async function sendWhatsappReply(to: string, body: string): Promise<void> {
  if (!env.WHATSAPP_ACCESS_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) {
    console.log(`[DEV WHATSAPP] Para: ${to}`);
    return;
  }

  const url = `https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error("Error enviando respuesta por WhatsApp:", errText.slice(0, 200));
  }
}

export async function processIncomingWhatsappMessage(params: {
  from: string;
  text: string;
  messageId: string;
}): Promise<void> {
  const { from, text, messageId } = params;

  const [users] = await pool.query<UserRow[]>(
    `SELECT id, full_name, currency
     FROM users
     WHERE whatsapp_phone = ? AND deleted_at IS NULL
     LIMIT 1`,
    [from]
  );

  if (users.length === 0) {
    await sendWhatsappReply(
      from,
      "Tu número no está vinculado a ninguna cuenta de Pegasus-Cash. Regístralo en tu perfil web para comenzar."
    );
    return;
  }

  const user = users[0];
  const userCurrency = normalizeCurrency(user.currency);
  const parsed = parseWhatsappCommand(text);

  if (!parsed) {
    await sendWhatsappReply(
      from,
      [
        "Formato no reconocido. Comandos disponibles:",
        "• gasto 25000 almuerzo",
        "• ingreso 1500000 nomina",
        "• tarjeta 120000 mercado",
        "• deuda 500000 banco",
        "• abono 100000 banco"
      ].join("\n")
    );
    return;
  }

  const formattedAmount = parsed.amount.toLocaleString(userCurrency === "COP" ? "es-CO" : "en-US");

  if (parsed.kind === "transaction") {
    const id = crypto.randomUUID();

    try {
      await pool.query(
        `INSERT INTO transactions
           (id, user_id, category_id, type, amount, currency, description, origin, idempotency_key)
         VALUES (?, ?, NULL, ?, ?, ?, ?, 'whatsapp', ?)`,
        [id, user.id, parsed.type, parsed.amount, userCurrency, parsed.description, `wa_${messageId}`]
      );
    } catch (err: unknown) {
      const mysqlErr = err as { code?: string };
      if (mysqlErr.code === "ER_DUP_ENTRY") return;
      throw err;
    }

    const label = parsed.type === "ingreso" ? "Ingreso" : "Gasto";
    await sendWhatsappReply(
      from,
      `${label} registrado en Pegasus-Cash:\n• Monto: $${formattedAmount} ${userCurrency}\n• Descripción: ${parsed.description}`
    );
    return;
  }

  if (parsed.kind === "new_debt") {
    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO debts (id, user_id, category_id, creditor, total_amount, paid_amount, status)
       VALUES (?, ?, NULL, ?, ?, 0, 'pendiente')`,
      [id, user.id, parsed.creditor, parsed.amount]
    );

    await sendWhatsappReply(
      from,
      `Deuda registrada en Pegasus-Cash:\n• Acreedor: ${parsed.creditor}\n• Total: $${formattedAmount} ${userCurrency}\n• Estado: pendiente`
    );
    return;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [debts] = await conn.query<DebtRow[]>(
      `SELECT id, creditor, total_amount, paid_amount, status
       FROM debts
       WHERE user_id = ?
         AND status IN ('pendiente', 'parcial')
         AND deleted_at IS NULL
         AND LOWER(creditor) LIKE ?
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [user.id, `%${parsed.creditor.toLowerCase()}%`]
    );

    if (debts.length === 0) {
      await conn.rollback();
      await sendWhatsappReply(
        from,
        `No encontré una deuda activa que coincida con "${parsed.creditor}".`
      );
      return;
    }

    const debt = debts[0];
    const newPaid = Number(debt.paid_amount) + parsed.amount;
    const total = Number(debt.total_amount);
    const finalPaid = Math.min(newPaid, total);
    const newStatus = finalPaid >= total ? "pagada" : "parcial";
    const remaining = Math.max(total - finalPaid, 0);

    await conn.query(
      `UPDATE debts
       SET paid_amount = ?, status = ?
       WHERE id = ? AND user_id = ?`,
      [finalPaid, newStatus, debt.id, user.id]
    );

    try {
      await conn.query(
        `INSERT INTO transactions
           (id, user_id, category_id, type, amount, currency, description, origin, idempotency_key)
         VALUES (?, ?, NULL, 'gasto', ?, ?, ?, 'whatsapp', ?)`,
        [
          crypto.randomUUID(),
          user.id,
          parsed.amount,
          userCurrency,
          `Abono deuda: ${debt.creditor}`,
          `wa_${messageId}`
        ]
      );
    } catch (err: unknown) {
      const mysqlErr = err as { code?: string };
      if (mysqlErr.code !== "ER_DUP_ENTRY") throw err;
    }

    await conn.commit();

    await sendWhatsappReply(
      from,
      [
        `Abono registrado en Pegasus-Cash:`,
        `• Deuda: ${debt.creditor}`,
        `• Abono: $${formattedAmount} ${userCurrency}`,
        `• Saldo pendiente: $${remaining.toLocaleString(userCurrency === "COP" ? "es-CO" : "en-US")} ${userCurrency}`,
        `• Estado: ${newStatus}`
      ].join("\n")
    );
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}