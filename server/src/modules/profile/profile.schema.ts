import { z } from "zod";

export const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2, "Mínimo 2 caracteres").max(120),
  whatsapp_phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[^\d]/g, ""))
    .refine((v) => v.length === 0 || (v.length >= 10 && v.length <= 15), {
      message: "Número de WhatsApp inválido (usa formato internacional sin +)"
    })
    .nullable()
    .optional(),
  currency: z.enum(["COP", "USD"])
}).strict();

export const updatePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Ingresa tu contraseña actual").max(128),
    new_password: z
      .string()
      .min(8, "Mínimo 8 caracteres")
      .max(128)
      .regex(/[A-Z]/, "Debe incluir al menos una mayúscula")
      .regex(/[0-9]/, "Debe incluir al menos un número"),
    confirm_password: z.string().max(128)
  })
  .strict()
  .refine((data) => data.new_password === data.confirm_password, {
    message: "Las contraseñas no coinciden",
    path: ["confirm_password"]
  });