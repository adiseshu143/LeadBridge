import { COMMON_COUNTRIES, ADDITIONAL_COUNTRIES } from "@/constants/buyers";

const COUNTRY_ALIASES: Record<string, string> = {
  us: "United States",
  usa: "United States",
  "u.s.": "United States",
  "u.s.a.": "United States",
  "united states of america": "United States",
  america: "United States",
  uk: "United Kingdom",
  "u.k.": "United Kingdom",
  "great britain": "United Kingdom",
  gb: "United Kingdom",
  england: "United Kingdom",
  uae: "United Arab Emirates",
  "u.a.e.": "United Arab Emirates",
  emirates: "United Arab Emirates",
  dubai: "United Arab Emirates",
  ca: "Canada",
  au: "Australia",
  aus: "Australia",
  de: "Germany",
  deutschland: "Germany",
  sg: "Singapore",
  in: "India",
  ind: "India",
  sa: "Saudi Arabia",
  ksa: "Saudi Arabia",
  fr: "France",
  nl: "Netherlands",
  holland: "Netherlands",
};

const ALL_KNOWN_COUNTRIES = new Set<string>([
  ...COMMON_COUNTRIES,
  ...ADDITIONAL_COUNTRIES,
]);

/**
 * Collapses repeated whitespace and trims leading/trailing spaces.
 */
export function cleanWhitespace(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\s+/g, " ").trim();
}

export function cleanNullable(value: unknown): string | null {
  const cleaned = cleanWhitespace(value);
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Normalizes a business email address (lowercase, trimmed) or returns null if empty.
 */
export function normalizeEmail(value: unknown): string | null {
  const cleaned = cleanWhitespace(value).toLowerCase();
  return cleaned.length > 0 ? cleaned : null;
}

export function isValidEmail(email: string): boolean {
  if (!email || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/**
 * Normalizes website URLs by prepending https:// when missing a protocol.
 */
export function normalizeWebsiteUrl(value: unknown): string | null {
  const raw = cleanWhitespace(value);
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) {
    return raw;
  }
  return `https://${raw}`;
}

export function isValidWebsiteUrl(value: string): boolean {
  try {
    const normalized = normalizeWebsiteUrl(value);
    if (!normalized) return false;
    const parsed = new URL(normalized);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.hostname.includes(".")
    );
  } catch {
    return false;
  }
}

/**
 * Extracts a normalized domain (e.g. "acme.com") from a URL or email domain.
 */
export function normalizeDomain(value: unknown): string | null {
  const raw = cleanWhitespace(value).toLowerCase();
  if (!raw) return null;

  try {
    const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const parsed = new URL(withProtocol);
    let host = parsed.hostname.toLowerCase();
    if (host.startsWith("www.")) {
      host = host.slice(4);
    }
    return host.includes(".") ? host : null;
  } catch {
    return null;
  }
}

/**
 * Normalizes phone numbers while preserving leading international '+' prefix.
 */
export function normalizePhone(value: unknown): string | null {
  const raw = cleanWhitespace(value);
  if (!raw) return null;
  const hasPlus = raw.startsWith("+");
  const digits = raw.replace(/[^\d]/g, "");
  if (digits.length < 5) return raw;
  return hasPlus ? `+${digits}` : digits;
}

/**
 * Standardizes common country abbreviations and casing.
 */
export function standardizeCountry(value: unknown): string {
  const cleaned = cleanWhitespace(value);
  if (!cleaned) return "";
  const lower = cleaned.toLowerCase();
  if (COUNTRY_ALIASES[lower]) {
    return COUNTRY_ALIASES[lower];
  }
  for (const known of ALL_KNOWN_COUNTRIES) {
    if (known.toLowerCase() === lower) {
      return known;
    }
  }
  return cleaned
    .split(" ")
    .map((part) =>
      part.length > 0
        ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
        : ""
    )
    .join(" ");
}

/**
 * Normalizes company name for duplicate comparison (does not mutate display name).
 */
export function normalizeCompanyName(value: unknown): string {
  return cleanWhitespace(value)
    .toLowerCase()
    .replace(/[.,&'"()]/g, " ")
    .replace(/\b(inc|llc|ltd|limited|corp|corporation|pvt|gmbh|plc|co)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Prevents spreadsheet formula injection (CSV/Excel cells starting with =, +, -, @, tab, CR).
 */
export function sanitizeSpreadsheetCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Parses comma-separated or array tags into a clean deduplicated string array.
 */
export function parseTags(value: unknown): string[] {
  if (Array.isArray(value)) {
    return Array.from(
      new Set(value.map((item) => cleanWhitespace(item)).filter(Boolean))
    );
  }
  if (typeof value === "string") {
    return Array.from(
      new Set(
        value
          .split(",")
          .map((item) => cleanWhitespace(item))
          .filter(Boolean)
      )
    );
  }
  return [];
}

/**
 * Builds deterministic deduplication keys without collapsing distinct employees at the same company.
 */
export function buildDuplicateKeys(input: {
  businessEmail?: string | null;
  companyWebsite?: string | null;
  contactName?: string | null;
  companyName: string;
  country: string;
}) {
  const normalizedEmail = normalizeEmail(input.businessEmail);
  const normalizedDomain = normalizeDomain(input.companyWebsite);
  const contactIdentity = cleanWhitespace(input.contactName).toLowerCase();
  const companyCountryKey = `${normalizeCompanyName(input.companyName)}::${standardizeCountry(input.country).toLowerCase()}`;

  const domainContactKey =
    normalizedDomain && contactIdentity
      ? `${normalizedDomain}::${contactIdentity}`
      : null;

  return {
    normalizedEmail,
    normalizedDomain,
    domainContactKey,
    companyCountryKey,
  };
}
