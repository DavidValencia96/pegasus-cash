import { Router, type Request, type Response } from "express";
import { env } from "../../config/env.js";
import { processIncomingWhatsappMessage } from "./whatsapp.service.js";

export const whatsappRouter = Router();

// 1. Verificación del Webhook (Meta hace un GET al registrar la URL)
whatsappRouter.get("/", (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === env.WHATSAPP_VERIFY_TOKEN) {
    console.log("Webhook de WhatsApp verificado correctamente.");
    res.status(200).send(challenge);
    return;
  }

  res.sendStatus(403);
});

// 2. Recepción de mensajes entrantes desde Meta Cloud API
whatsappRouter.post("/", async (req: Request, res: Response) => {
  // Meta exige responder 200 OK de inmediato
  res.sendStatus(200);

  try {
    const body = req.body;
    if (body?.object !== "whatsapp_business_account") return;

    const entry = body.entry?.[0];
    const change = entry?.changes?.[0];
    const value = change?.value;
    const message = value?.messages?.[0];

    // Solo procesamos mensajes de texto entrantes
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