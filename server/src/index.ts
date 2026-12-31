import crypto from "node:crypto";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { env } from "./config/env.js";
import { pool } from "./config/db.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { categoriesRouter } from "./modules/categories/categories.routes.js";
import { transactionsRouter } from "./modules/transactions/transactions.routes.js";
import { debtsRouter } from "./modules/debts/debts.routes.js";
import { recurringRouter } from "./modules/recurring/recurring.routes.js";
import { whatsappRouter } from "./modules/whatsapp/whatsapp.routes.js";
import { profileRouter } from "./modules/profile/profile.routes.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

function normalizeOrigin(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return `${url.protocol}//${url.host}`.toLowerCase();
  } catch {
    return null;
  }
}

const isProduction = env.NODE_ENV === "production";

const rawOrigins = [
  env.CLIENT_URL,
  env.API_PUBLIC_URL,
  ...(env.CORS_ORIGINS ? env.CORS_ORIGINS.split(",") : []),
  ...(!isProduction
    ? ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:4000", "http://127.0.0.1:4000"]
    : [])
].filter((v): v is string => Boolean(v && v.trim()));

const allowedOrigins = new Set(
  rawOrigins
    .map(normalizeOrigin)
    .filter((v): v is string => Boolean(v))
);

const connectSources = new Set<string>([
  "'self'",
  ...Array.from(allowedOrigins)
]);

app.use((req, res, next) => {
  const requestId = crypto.randomUUID();
  res.locals.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
});

app.use(
  helmet({
    frameguard: { action: "deny" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    crossOriginResourcePolicy: { policy: "same-site" },
    hsts: isProduction ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        "default-src": ["'self'"],
        "base-uri": ["'self'"],
        "form-action": ["'self'"],
        "frame-ancestors": ["'none'"],
        "object-src": ["'none'"],
        "script-src": ["'self'"],
        "style-src": ["'self'", "'unsafe-inline'"],
        "img-src": ["'self'", "data:", "blob:"],
        "font-src": ["'self'", "data:"],
        "connect-src": Array.from(connectSources),
        ...(isProduction ? { "upgrade-insecure-requests": [] } : {})
      }
    }
  })
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }

      const normalized = normalizeOrigin(origin);
      if (normalized && allowedOrigins.has(normalized)) {
        callback(null, true);
        return;
      }

      callback(new Error("Origen no permitido por CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 600
  })
);

app.use(cookieParser());
app.use(
  express.json({
    limit: "1mb",
    verify(req, _res, buf) {
      (req as express.Request & { rawBody?: Buffer }).rawBody = Buffer.from(buf);
    }
  })
);

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 240,
  standardHeaders: "draft-7",
  legacyHeaders: false
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: "draft-7",
  legacyHeaders: false
});

const strictAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator(req) {
    const ipKey = ipKeyGenerator(req.ip ?? "");
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    return `${ipKey}:${email}`;
  }
});

app.use(globalLimiter);

app.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, db: "connected" });
  } catch (err) {
    console.error("Error de conexión DB:", err);
    res.status(503).json({ ok: false, db: "disconnected" });
  }
});

app.use("/api/auth/login", strictAuthLimiter);
app.use("/api/auth/register", strictAuthLimiter);
app.use("/api/auth/verify-email", strictAuthLimiter);
app.use("/api/auth/forgot-password", strictAuthLimiter);
app.use("/api/auth/reset-password", strictAuthLimiter);
app.use("/api/auth", authLimiter, authRouter);

app.use("/api/categories", categoriesRouter);
app.use("/api/transactions", transactionsRouter);
app.use("/api/debts", debtsRouter);
app.use("/api/recurring", recurringRouter);
app.use("/api/profile", profileRouter);
app.use("/api/webhooks/whatsapp", whatsappRouter);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof Error && err.message === "Origen no permitido por CORS") {
    res.status(403).json({ ok: false, error: "Origen no permitido" });
    return;
  }
  const requestId = res.locals.requestId as string | undefined;
  console.error(`Error no controlado [${requestId ?? "n/a"}]:`, err);
  res.status(500).json({ ok: false, error: "Error interno del servidor", requestId });
});

app.listen(env.PORT, () => {
  console.log(`API pegasus-cash corriendo en puerto ${env.PORT}`);
});