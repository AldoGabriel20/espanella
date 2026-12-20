import { z } from "zod";
import { id } from "@/content/id";

const e = id.auth.errors;

// Password rules from file 01 section 5.1 and file 08 section 5.
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_BYTES = 72;

export const passwordByteLength = (s: string) => new TextEncoder().encode(s).length;

const email = z
  .string()
  .min(1, e.emailRequired)
  .max(254, e.emailTooLong)
  .email(e.emailInvalid);

const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, e.passwordTooShort)
  .refine((s) => passwordByteLength(s) <= PASSWORD_MAX_BYTES, e.passwordTooLong);

export const loginSchema = z.object({
  email,
  password: z.string().min(1, e.passwordRequired).max(128, e.passwordTooLong),
});

export const registerSchema = z.object({
  full_name: z.string().trim().min(1, e.nameRequired).max(100),
  email,
  phone: z.string().max(20, e.phoneTooLong),
  password: newPassword,
});

export const forgotSchema = z.object({ email });

export const resetSchema = z
  .object({ password: newPassword, confirm: z.string().min(1, e.confirmRequired) })
  .refine((d) => d.password === d.confirm, { message: e.confirmMismatch, path: ["confirm"] });

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, e.passwordRequired),
    new_password: newPassword,
    confirm: z.string().min(1, e.confirmRequired),
  })
  .refine((d) => d.new_password === d.confirm, { message: e.confirmMismatch, path: ["confirm"] })
  .refine((d) => d.new_password !== d.current_password, {
    message: id.security.sameAsCurrent,
    path: ["new_password"],
  });

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ForgotValues = z.infer<typeof forgotSchema>;
export type ResetValues = z.infer<typeof resetSchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
