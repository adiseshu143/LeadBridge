import { z } from "zod";
import { EXPORT_FORMATS, PAGINATION_SIZES } from "@/constants/buyers";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().toLowerCase().email("Valid email address is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long")
    .refine((val) => /[A-Za-z]/.test(val) && /\d/.test(val), {
      message: "Password must include at least one letter and one number",
    }),
  companyName: z.string().trim().max(150).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email address is required"),
  password: z.string().min(1, "Password is required"),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  companyName: z.string().trim().max(150).optional().nullable(),
  defaultExportFormat: z.enum(EXPORT_FORMATS),
  defaultCountry: z.string().trim().min(2).max(100),
  defaultPaginationSize: z
    .number()
    .int()
    .refine((v) => (PAGINATION_SIZES as readonly number[]).includes(v), {
      message: "Invalid pagination size",
    }),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(128)
    .refine((val) => /[A-Za-z]/.test(val) && /\d/.test(val), {
      message: "Password must include at least one letter and one number",
    }),
});
