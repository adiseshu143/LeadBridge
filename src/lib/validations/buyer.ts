import { z } from "zod";
import {
  LEAD_STATUSES,
  PRIORITIES,
  VERIFICATION_STATUSES,
} from "@/constants/buyers";
import {
  cleanNullable,
  cleanWhitespace,
  isValidEmail,
  isValidWebsiteUrl,
  normalizeDomain,
  normalizeEmail,
  normalizePhone,
  normalizeWebsiteUrl,
  parseTags,
  standardizeCountry,
} from "@/lib/validations/cleaning";

const optionalEmailSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => normalizeEmail(val))
  .refine((val) => val === null || isValidEmail(val), {
    message: "Please enter a valid business email address",
  });

const optionalUrlSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => normalizeWebsiteUrl(val))
  .refine((val) => val === null || isValidWebsiteUrl(val), {
    message: "Please enter a valid URL (e.g. https://example.com)",
  });

const optionalText = (max = 500) =>
  z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => cleanNullable(val))
    .refine((val) => val === null || val.length <= max, {
      message: `Must be ${max} characters or fewer`,
    });

export const buyerInputSchema = z.object({
  companyName: z
    .string()
    .transform((val) => cleanWhitespace(val))
    .refine((val) => val.length >= 2 && val.length <= 200, {
      message: "Company name is required (2-200 characters)",
    }),
  companyWebsite: optionalUrlSchema.optional(),
  industry: optionalText(120).optional(),
  companySize: optionalText(60).optional(),
  businessType: optionalText(60).optional(),
  country: z
    .string()
    .transform((val) => standardizeCountry(val))
    .refine((val) => val.length >= 2 && val.length <= 100, {
      message: "Country is required",
    }),
  state: optionalText(120).optional(),
  city: optionalText(120).optional(),
  companyLinkedin: optionalUrlSchema.optional(),
  contactName: optionalText(150).optional(),
  designation: optionalText(150).optional(),
  department: optionalText(120).optional(),
  businessEmail: optionalEmailSchema.optional(),
  businessPhone: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => normalizePhone(val))
    .optional(),
  professionalProfile: optionalUrlSchema.optional(),
  requirementTitle: optionalText(250).optional(),
  requirementDescription: optionalText(4000).optional(),
  requiredSkills: optionalText(1000).optional(),
  hiringType: optionalText(100).optional(),
  expectedBudget: optionalText(100).optional(),
  currency: optionalText(10).optional(),
  openings: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined || val === "") return null;
      const num = typeof val === "number" ? val : Number(String(val).trim());
      return Number.isFinite(num) && num >= 0 ? Math.floor(num) : NaN;
    })
    .refine((val) => val === null || !Number.isNaN(val), {
      message: "Number of openings must be a valid non-negative integer",
    })
    .optional(),
  priority: z.enum(PRIORITIES).default("Medium"),
  dataSource: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => cleanNullable(val) ?? "Manual Entry")
    .optional(),
  sourceUrl: optionalUrlSchema.optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).default("Pending"),
  verificationEvidence: optionalText(500).optional(),
  leadStatus: z.enum(LEAD_STATUSES).default("New"),
  tags: z
    .union([z.array(z.string()), z.string(), z.null(), z.undefined()])
    .transform((val) => parseTags(val))
    .optional(),
  notes: optionalText(5000).optional(),
});

export type BuyerInput = z.infer<typeof buyerInputSchema>;

export const buyerPatchSchema = buyerInputSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one field must be provided for update" }
);

export const bulkUpdateSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
  leadStatus: z.enum(LEAD_STATUSES).optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).optional(),
  verificationEvidence: optionalText(500).optional(),
  priority: z.enum(PRIORITIES).optional(),
});

export const bulkDeleteSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
});

/**
 * Prepares normalized database columns from a validated BuyerInput.
 * Note: Never automatically promotes an email format check to "Verified".
 */
export function prepareBuyerDbValues(input: BuyerInput) {
  const companyWebsite = input.companyWebsite ?? null;
  const businessEmail = input.businessEmail ?? null;
  const emailDomain = businessEmail
    ? businessEmail.split("@")[1] ?? null
    : null;
  const normalizedDomain =
    normalizeDomain(companyWebsite) ?? normalizeDomain(emailDomain);

  // Never promote a valid email format automatically to Verified; keep explicit verificationStatus.
  const verificationStatus = input.verificationStatus ?? "Pending";
  const verificationEvidence = input.verificationEvidence ?? null;

  return {
    companyName: input.companyName,
    companyWebsite,
    normalizedDomain,
    industry: input.industry ?? null,
    companySize: input.companySize ?? null,
    businessType: input.businessType ?? null,
    country: input.country,
    state: input.state ?? null,
    city: input.city ?? null,
    companyLinkedin: input.companyLinkedin ?? null,
    contactName: input.contactName ?? null,
    designation: input.designation ?? null,
    department: input.department ?? null,
    businessEmail,
    normalizedEmail: businessEmail ? businessEmail.toLowerCase() : null,
    businessPhone: input.businessPhone ?? null,
    professionalProfile: input.professionalProfile ?? null,
    requirementTitle: input.requirementTitle ?? null,
    requirementDescription: input.requirementDescription ?? null,
    requiredSkills: input.requiredSkills ?? null,
    hiringType: input.hiringType ?? null,
    expectedBudget: input.expectedBudget ?? null,
    currency: input.currency ?? "USD",
    openings: input.openings ?? null,
    priority: input.priority ?? "Medium",
    dataSource: input.dataSource ?? "Manual Entry",
    sourceUrl: input.sourceUrl ?? null,
    verificationStatus,
    verificationEvidence,
    leadStatus: input.leadStatus ?? "New",
    tags: input.tags ?? [],
    notes: input.notes ?? null,
  };
}
