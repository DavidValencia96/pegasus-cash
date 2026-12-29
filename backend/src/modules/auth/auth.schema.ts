import { z } from "zod";

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(255).toLowerCase(),
  password: z.string().min(8).max(128)
}).strict();

export const verifyEmailSchema = z.object({
  email: z.string().trim().email().max(255).toLowerCase(),
  code: z.string().regex(/^\d{6}$/, "El código debe tener 6 dígitos")
}).strict();

export const loginSchema = z.object({
  email: z.string().trim().email().max(255).toLowerCase(),
  password: z.string().min(1).max(128)
}).strict();

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(255).toLowerCase()
}).strict();

export const resetPasswordSchema = z.object({
  email: z.string().trim().email().max(255).toLowerCase(),
  code: z.string().regex(/^\d{6}$/, "El código debe tener 6 dígitos"),
  newPassword: z.string().min(8).max(128)
}).strict();