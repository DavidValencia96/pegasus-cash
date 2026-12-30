import crypto from "node:crypto";
import { Router, type Request, type Response } from "express";
import { env } from "../../config/env.js";
import { processIncomingWhatsappMessage } from "./whatsapp.service.js";

export const whatsappRouter = Router();

type RawBodyRequest = Request & { rawBody?: Buffer };

function verifyMetaSignature(req: RawBodyRequest): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    return env.NODE_ENV !== "production";
  }

  const signatureHeader = req.get("x-hub-signature-256");
  if (!signatureHeader || !signatureHeader.startsWith("sha256=") || !req.rawBody) {
    return false;
  }

  const expected =
    "sha256=" +
    crypto.createHmac("sha256", appSecret).update(req.rawBody).digest("hex");

  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

whatsappRouter.get("/", (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === env.WHATSAPP_VERIFY_TOKEN) {
    res.status(200).send(challenge);
    return;
  }

  res.sendStatus(403);
});

whatsappRouter.post("/", async (req: RawBodyRequest, res: Response) => {
  if (!verifyMetaSignature(req)) {
    res.sendStatus(401);
    return;
  }

  res.sendStatus(200);

  try {
    const body = req.body;
    if (body?.object !== "whatsapp_business_account") return;

    const entry = body.entry?.[0];
    const change = entry?.changes?.[0];
    const value = change?.value;
    const message = value?.messages?.[0];

    if (!message || message.type !== "text") return;

    const from = String(message.from || "").trim();
    const text = String(message.text?.body || "").trim();
    const messageId = String(message.id || "").trim();

    if (!from || !text || !messageId) return;

    await processIncomingWhatsappMessage({ from, text, messageId });
  } catch (err) {
    console.error("Error procesando webhook de WhatsApp:", err);
  }
});