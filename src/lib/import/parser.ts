import ExcelJS from "exceljs";
import Papa from "papaparse";
import { buyerInputSchema, type BuyerInput } from "@/lib/validations/buyer";
import {
  buildDuplicateKeys,
  cleanWhitespace,
} from "@/lib/validations/cleaning";

export const BUYER_IMPORT_FIELDS = [
  { key: "companyName", label: "Company Name", required: true },
  { key: "country", label: "Country", required: true },
  { key: "companyWebsite", label: "Company Website", required: false },
  { key: "industry", label: "Industry", required: false },
  { key: "companySize", label: "Company Size", required: false },
  { key: "businessType", label: "Business Type", required: false },
  { key: "state", label: "State / Region", required: false },
  { key: "city", label: "City", required: false },
  { key: "companyLinkedin", label: "Company LinkedIn URL", required: false },
  { key: "contactName", label: "Contact Person Name", required: false },
  { key: "designation", label: "Designation", required: false },
  { key: "department", label: "Department", required: false },
  { key: "businessEmail", label: "Business Email", required: false },
  { key: "businessPhone", label: "Business Phone", required: false },
  { key: "professionalProfile", label: "Professional Profile URL", required: false },
  { key: "requirementTitle", label: "Requirement Title", required: false },
  { key: "requirementDescription", label: "Requirement Description", required: false },
  { key: "requiredSkills", label: "Required Skills", required: false },
  { key: "hiringType", label: "Hiring Type", required: false },
  { key: "expectedBudget", label: "Expected Budget", required: false },
  { key: "currency", label: "Currency", required: false },
  { key: "openings", label: "Number of Openings", required: false },
  { key: "priority", label: "Priority", required: false },
  { key: "leadStatus", label: "Lead Status", required: false },
  { key: "tags", label: "Tags", required: false },
  { key: "notes", label: "Notes", required: false },
] as const;

export type BuyerImportFieldKey = (typeof BUYER_IMPORT_FIELDS)[number]["key"];
export type ColumnMapping = Record<string, BuyerImportFieldKey | "">;

const HEADER_SYNONYMS: Record<string, BuyerImportFieldKey> = {
  company: "companyName",
  "company name": "companyName",
  organization: "companyName",
  "organization name": "companyName",
  buyer: "companyName",
  website: "companyWebsite",
  "company website": "companyWebsite",
  url: "companyWebsite",
  domain: "companyWebsite",
  industry: "industry",
  sector: "industry",
  "company size": "companySize",
  employees: "companySize",
  size: "companySize",
  "business type": "businessType",
  country: "country",
  nation: "country",
  state: "state",
  region: "state",
  province: "state",
  city: "city",
  location: "city",
  "company linkedin": "companyLinkedin",
  "company linkedin url": "companyLinkedin",
  contact: "contactName",
  "contact name": "contactName",
  "contact person": "contactName",
  "contact person name": "contactName",
  "full name": "contactName",
  name: "contactName",
  designation: "designation",
  title: "designation",
  "job title": "designation",
  role: "designation",
  department: "department",
  email: "businessEmail",
  "business email": "businessEmail",
  "work email": "businessEmail",
  "email address": "businessEmail",
  phone: "businessPhone",
  "business phone": "businessPhone",
  "phone number": "businessPhone",
  mobile: "businessPhone",
  "professional profile": "professionalProfile",
  "profile url": "professionalProfile",
  linkedin: "professionalProfile",
  "requirement title": "requirementTitle",
  requirement: "requirementTitle",
  "requirement description": "requirementDescription",
  description: "requirementDescription",
  skills: "requiredSkills",
  "required skills": "requiredSkills",
  "hiring type": "hiringType",
  budget: "expectedBudget",
  "expected budget": "expectedBudget",
  currency: "currency",
  openings: "openings",
  "number of openings": "openings",
  priority: "priority",
  "lead status": "leadStatus",
  status: "leadStatus",
  tags: "tags",
  notes: "notes",
};

export function suggestColumnMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const used = new Set<string>();

  for (const header of headers) {
    const normalized = cleanWhitespace(header).toLowerCase().replace(/[_-]+/g, " ");
    const matched = HEADER_SYNONYMS[normalized];
    if (matched && !used.has(matched)) {
      mapping[header] = matched;
      used.add(matched);
    } else {
      mapping[header] = "";
    }
  }
  return mapping;
}

function cellValueToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (value instanceof Date) {
    return value.toISOString().split("T")[0];
  }
  if (typeof value === "object") {
    if ("text" in value && typeof value.text === "string") {
      return value.text;
    }
    if ("hyperlink" in value && typeof value.hyperlink === "string") {
      return value.hyperlink;
    }
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("");
    }
    if ("result" in value && value.result !== undefined) {
      return String(value.result);
    }
  }
  return String(value);
}

export interface ParsedSpreadsheet {
  headers: string[];
  rows: Array<Record<string, string>>;
  fileType: "xlsx" | "csv";
}

export async function parseSpreadsheetBuffer(
  buffer: Buffer,
  fileName: string
): Promise<ParsedSpreadsheet> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".csv")) {
    const text = buffer.toString("utf-8").replace(/^\uFEFF/, "");
    const parsed = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => cleanWhitespace(h),
    });

    if (parsed.errors.length > 0 && parsed.data.length === 0) {
      throw new Error(`CSV parse error: ${parsed.errors[0].message}`);
    }

    const headers = (parsed.meta.fields ?? []).filter(Boolean);
    const rows = parsed.data
      .map((row) => {
        const cleaned: Record<string, string> = {};
        for (const header of headers) {
          cleaned[header] = cleanWhitespace(row[header] ?? "");
        }
        return cleaned;
      })
      .filter((row) => Object.values(row).some((v) => v.length > 0));

    return { headers, rows, fileType: "csv" };
  }

  if (lower.endsWith(".xlsx")) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      throw new Error("The Excel workbook does not contain any worksheets.");
    }

    const headers: string[] = [];
    const headerRow = worksheet.getRow(1);
    headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      headers[colNumber - 1] = cleanWhitespace(cellValueToString(cell.value));
    });

    const validHeaders = headers.filter(Boolean);
    if (validHeaders.length === 0) {
      throw new Error("No column headers found in row 1 of the worksheet.");
    }

    const rows: Array<Record<string, string>> = [];
    worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber === 1) return;
      const record: Record<string, string> = {};
      let hasAnyValue = false;
      headers.forEach((header, idx) => {
        if (!header) return;
        const val = cleanWhitespace(
          cellValueToString(row.getCell(idx + 1).value)
        );
        if (val) hasAnyValue = true;
        record[header] = val;
      });
      if (hasAnyValue) {
        rows.push(record);
      }
    });

    return { headers: validHeaders, rows, fileType: "xlsx" };
  }

  throw new Error("Unsupported file format. Only .xlsx and .csv files are supported.");
}

export interface ExistingBuyerIndex {
  byEmail: Map<string, string>; // normalizedEmail -> buyerId
  byDomainContact: Map<string, string>; // domain::contact -> buyerId
  byCompanyCountry: Map<string, string>; // normalizedCompany::country -> buyerId
}

export interface ValidatedImportRow {
  rowNumber: number;
  raw: Record<string, string>;
  status: "valid" | "invalid" | "duplicate";
  errors: string[];
  duplicateReason?: string;
  matchedBuyerId?: string;
  duplicateMatchType?: "exact_email" | "domain_contact" | "company_country";
  normalizedData?: BuyerInput;
}

export function validateAndDetectDuplicates(
  rows: Array<Record<string, string>>,
  mapping: ColumnMapping,
  existingIndex: ExistingBuyerIndex,
  fileType: "xlsx" | "csv"
): {
  results: ValidatedImportRow[];
  summary: {
    totalRecords: number;
    validRecords: number;
    invalidRecords: number;
    duplicateRecords: number;
  };
} {
  const seenEmails = new Map<string, number>();
  const seenDomainContacts = new Map<string, number>();
  const seenCompanyCountry = new Map<string, number>();

  const results: ValidatedImportRow[] = [];
  let validRecords = 0;
  let invalidRecords = 0;
  let duplicateRecords = 0;

  rows.forEach((rawRow, index) => {
    const rowNumber = index + 2; // +1 for 1-index, +1 for header row
    const mappedInput: Record<string, unknown> = {
      dataSource: fileType === "xlsx" ? "Excel Import" : "CSV Import",
      verificationStatus: "Pending", // Never mark valid email format automatically as Verified
      leadStatus: "New",
      priority: "Medium",
    };

    for (const [sourceCol, targetField] of Object.entries(mapping)) {
      if (!targetField) continue;
      const cellVal = rawRow[sourceCol];
      if (cellVal !== undefined && cellVal !== "") {
        mappedInput[targetField] = cellVal;
      }
    }

    // Force Pending verification regardless of spreadsheet text unless verified via supported provider
    mappedInput.verificationStatus = "Pending";

    const parsed = buyerInputSchema.safeParse(mappedInput);
    if (!parsed.success) {
      invalidRecords += 1;
      results.push({
        rowNumber,
        raw: rawRow,
        status: "invalid",
        errors: parsed.error.issues.map(
          (issue) => `${issue.path.join(".") || "row"}: ${issue.message}`
        ),
      });
      return;
    }

    const data = parsed.data;
    const keys = buildDuplicateKeys({
      businessEmail: data.businessEmail,
      companyWebsite: data.companyWebsite,
      contactName: data.contactName,
      companyName: data.companyName,
      country: data.country,
    });

    // 1. Check identical normalized business email (DB or earlier in file)
    if (keys.normalizedEmail) {
      const existingId = existingIndex.byEmail.get(keys.normalizedEmail);
      const inFileRow = seenEmails.get(keys.normalizedEmail);
      if (existingId || inFileRow) {
        duplicateRecords += 1;
        results.push({
          rowNumber,
          raw: rawRow,
          status: "duplicate",
          errors: [],
          duplicateMatchType: "exact_email",
          matchedBuyerId: existingId,
          duplicateReason: existingId
            ? `Matches existing buyer with email ${keys.normalizedEmail}`
            : `Duplicate email ${keys.normalizedEmail} already appeared on row ${inFileRow}`,
          normalizedData: data,
        });
        return;
      }
      seenEmails.set(keys.normalizedEmail, rowNumber);
    }

    // 2. Check identical company domain + contact identity
    if (keys.domainContactKey) {
      const existingId = existingIndex.byDomainContact.get(keys.domainContactKey);
      const inFileRow = seenDomainContacts.get(keys.domainContactKey);
      if (existingId || inFileRow) {
        duplicateRecords += 1;
        results.push({
          rowNumber,
          raw: rawRow,
          status: "duplicate",
          errors: [],
          duplicateMatchType: "domain_contact",
          matchedBuyerId: existingId,
          duplicateReason: existingId
            ? `Matches existing contact at domain ${keys.normalizedDomain}`
            : `Duplicate contact at domain ${keys.normalizedDomain} on row ${inFileRow}`,
          normalizedData: data,
        });
        return;
      }
      seenDomainContacts.set(keys.domainContactKey, rowNumber);
    }

    // 3. Check identical normalized company name + country (only when contact email differs or is absent — flag for review)
    if (!keys.normalizedEmail) {
      const existingId = existingIndex.byCompanyCountry.get(keys.companyCountryKey);
      const inFileRow = seenCompanyCountry.get(keys.companyCountryKey);
      if (existingId || inFileRow) {
        duplicateRecords += 1;
        results.push({
          rowNumber,
          raw: rawRow,
          status: "duplicate",
          errors: [],
          duplicateMatchType: "company_country",
          matchedBuyerId: existingId,
          duplicateReason: existingId
            ? `Possible duplicate company (${data.companyName}, ${data.country}) without distinct email`
            : `Possible duplicate company (${data.companyName}, ${data.country}) on row ${inFileRow}`,
          normalizedData: data,
        });
        return;
      }
    }
    seenCompanyCountry.set(keys.companyCountryKey, rowNumber);

    validRecords += 1;
    results.push({
      rowNumber,
      raw: rawRow,
      status: "valid",
      errors: [],
      normalizedData: data,
    });
  });

  return {
    results,
    summary: {
      totalRecords: rows.length,
      validRecords,
      invalidRecords,
      duplicateRecords,
    },
  };
}

export async function generateImportTemplateWorkbook(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "LeadBridge";
  const sheet = workbook.addWorksheet("Buyers Template", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  const columns = [
    { header: "Company Name", key: "companyName", width: 26 },
    { header: "Country", key: "country", width: 18 },
    { header: "Company Website", key: "companyWebsite", width: 28 },
    { header: "Industry", key: "industry", width: 24 },
    { header: "Company Size", key: "companySize", width: 14 },
    { header: "Business Type", key: "businessType", width: 14 },
    { header: "State", key: "state", width: 16 },
    { header: "City", key: "city", width: 16 },
    { header: "Contact Person Name", key: "contactName", width: 22 },
    { header: "Designation", key: "designation", width: 24 },
    { header: "Department", key: "department", width: 16 },
    { header: "Business Email", key: "businessEmail", width: 28 },
    { header: "Business Phone", key: "businessPhone", width: 18 },
    { header: "Requirement Title", key: "requirementTitle", width: 28 },
    { header: "Hiring Type", key: "hiringType", width: 16 },
    { header: "Priority", key: "priority", width: 12 },
    { header: "Lead Status", key: "leadStatus", width: 14 },
    { header: "Tags", key: "tags", width: 20 },
    { header: "Notes", key: "notes", width: 32 },
  ];

  sheet.columns = columns;

  const headerRow = sheet.getRow(1);
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F172A" },
    };
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.alignment = { vertical: "middle", horizontal: "left" };
  });
  headerRow.height = 24;

  sheet.addRow({
    companyName: "Northstar Talent Group (Example)",
    country: "United States",
    companyWebsite: "https://northstartalent.example.com",
    industry: "Recruitment and Staffing",
    companySize: "51-200",
    businessType: "B2B",
    state: "Texas",
    city: "Austin",
    contactName: "Claire Donovan",
    designation: "Talent Acquisition Manager",
    department: "Human Resources",
    businessEmail: "claire.donovan@northstartalent.example.com",
    businessPhone: "+15125550142",
    requirementTitle: "Senior Full-Stack Engineers",
    hiringType: "Contract",
    priority: "High",
    leadStatus: "New",
    tags: "IT, Staffing, USA",
    notes: "Sample template row — replace with your buyer records.",
  });

  sheet.getColumn("businessPhone").numFmt = "@";
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columns.length },
  };

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
