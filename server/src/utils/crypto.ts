import crypto from "node:crypto";
import { env } from "../config/env.js";

export function generateNumericOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashSecret(value: string): string {
  return crypto
    .createHmac("sha256", env.OTP_PEPPER)
    .update(value)
    .digest("hex");
}

export function safeCompareHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}