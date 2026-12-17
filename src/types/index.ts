export type LeadStatus =
  | "New"
  | "Interested"
  | "Contacted"
  | "Follow-up"
  | "Qualified"
  | "Converted"
  | "Rejected";

export type VerificationStatus = "Pending" | "Verified" | "Invalid";
export type Priority = "Low" | "Medium" | "High";
export type ExportFormat = "xlsx" | "csv" | "json";

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message: string;
  error?: string;
}

export interface BuyerRecord {
  id: string;
  userId: string;
  companyName: string;
  companyWebsite: string | null;
  normalizedDomain: string | null;
  industry: string | null;
  companySize: string | null;
  businessType: string | null;
  country: string;
  state: string | null;
  city: string | null;
  companyLinkedin: string | null;
  contactName: string | null;
  designation: string | null;
  department: string | null;
  businessEmail: string | null;
  normalizedEmail: string | null;
  businessPhone: string | null;
  professionalProfile: string | null;
  requirementTitle: string | null;
  requirementDescription: string | null;
  requiredSkills: string | null;
  hiringType: string | null;
  expectedBudget: string | null;
  currency: string | null;
  openings: number | null;
  priority: string;
  dataSource: string;
  sourceUrl: string | null;
  verificationStatus: string;
  verificationEvidence: string | null;
  leadStatus: string;
  tags: string[];
  notes: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface SavedListSummary {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  buyerCount: number;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface ProviderCapability {
  id: "hunter" | "apollo";
  name: string;
  configured: boolean;
  description: string;
  supportedFilters: string[];
  setupEnvVar: string;
  setupInstructions: string;
}

export interface DiscoveredBuyer {
  externalId: string;
  provider: string;
  companyName: string;
  companyWebsite: string | null;
  country: string;
  state: string | null;
  city: string | null;
  industry: string | null;
  companySize: string | null;
  contactName: string | null;
  designation: string | null;
  department: string | null;
  businessEmail: string | null;
  businessPhone: string | null;
  professionalProfile: string | null;
  companyLinkedin: string | null;
  sourceUrl: string | null;
  verificationStatus: VerificationStatus;
  verificationEvidence: string | null;
  lastUpdated: string | null;
  alreadyExists?: boolean;
}
