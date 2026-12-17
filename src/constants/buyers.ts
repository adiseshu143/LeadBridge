export const COMMON_COUNTRIES = [
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "Germany",
  "United Arab Emirates",
  "Singapore",
  "India",
  "Saudi Arabia",
  "France",
  "Netherlands",
] as const;

export const ADDITIONAL_COUNTRIES = [
  "Austria",
  "Belgium",
  "Brazil",
  "China",
  "Denmark",
  "Finland",
  "Hong Kong",
  "Ireland",
  "Israel",
  "Italy",
  "Japan",
  "Malaysia",
  "Mexico",
  "New Zealand",
  "Norway",
  "Poland",
  "Portugal",
  "Qatar",
  "South Africa",
  "South Korea",
  "Spain",
  "Sweden",
  "Switzerland",
  "Other",
] as const;

export const ALL_COUNTRIES = [
  ...COMMON_COUNTRIES,
  ...ADDITIONAL_COUNTRIES,
] as const;

export const INDUSTRIES = [
  "Information Technology",
  "Recruitment and Staffing",
  "Healthcare",
  "Manufacturing",
  "Construction",
  "Education",
  "Finance",
  "Retail",
  "Logistics",
  "Engineering",
  "Consulting",
  "Other",
] as const;

export const DESIGNATIONS = [
  "CEO",
  "Founder",
  "CTO",
  "HR Manager",
  "Recruitment Manager",
  "Talent Acquisition Manager",
  "Hiring Manager",
  "Business Development Manager",
  "Procurement Manager",
  "Director",
  "Other",
] as const;

export const COMPANY_SIZES = [
  "1-10",
  "11-50",
  "51-200",
  "201-500",
  "501-1000",
  "1001-5000",
  "5000+",
] as const;

export const BUSINESS_TYPES = [
  "B2B",
  "Enterprise",
  "Agency",
  "SMB",
  "Startup",
  "Government",
  "Non-Profit",
  "Other",
] as const;

export const LEAD_STATUSES = [
  "New",
  "Interested",
  "Contacted",
  "Follow-up",
  "Qualified",
  "Converted",
  "Rejected",
] as const;

export const VERIFICATION_STATUSES = [
  "Pending",
  "Verified",
  "Invalid",
] as const;

export const PRIORITIES = ["Low", "Medium", "High"] as const;

export const HIRING_TYPES = [
  "Full-Time",
  "Contract",
  "Contract-to-Hire",
  "Executive Search",
  "RPO",
  "Project-Based",
  "Other",
] as const;

export const CURRENCIES = [
  "USD",
  "GBP",
  "EUR",
  "CAD",
  "AUD",
  "AED",
  "SGD",
  "INR",
  "SAR",
] as const;

export const DATA_SOURCES = [
  "Manual Entry",
  "Manual Research",
  "Excel Import",
  "CSV Import",
  "Hunter.io",
  "Apollo.io",
  "Other API",
] as const;

export const PAGINATION_SIZES = [10, 25, 50, 100] as const;

export const EXPORT_FORMATS = ["xlsx", "csv", "json"] as const;
