import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import {
  buildDuplicateKeys,
  isValidEmail,
  isValidWebsiteUrl,
  normalizeDomain,
  normalizeEmail,
  normalizePhone,
  normalizeWebsiteUrl,
  sanitizeSpreadsheetCell,
  standardizeCountry,
} from "../src/lib/validations/cleaning";
import { buyerInputSchema, prepareBuyerDbValues } from "../src/lib/validations/buyer";
import {
  parseSpreadsheetBuffer,
  suggestColumnMapping,
  validateAndDetectDuplicates,
  type ExistingBuyerIndex,
} from "../src/lib/import/parser";
import {
  buildExportFilename,
  generateExportBuffer,
} from "../src/lib/export/generator";
import type { BuyerRecord } from "../src/types";

describe("Data cleaning and normalization", () => {
  it("normalizes emails, domains, websites, phones, and countries", () => {
    expect(normalizeEmail("  Alex.Rivera@Acme.COM  ")).toBe(
      "alex.rivera@acme.com"
    );
    expect(isValidEmail("alex.rivera@acme.com")).toBe(true);
    expect(isValidEmail("invalid-email")).toBe(false);

    expect(normalizeWebsiteUrl("acme.com")).toBe("https://acme.com");
    expect(isValidWebsiteUrl("acme.com")).toBe(true);
    expect(normalizeDomain("https://www.ACME.com/about")).toBe("acme.com");

    expect(normalizePhone("+1 (415) 555-0199")).toBe("+14155550199");
    expect(standardizeCountry("usa")).toBe("United States");
    expect(standardizeCountry("UK")).toBe("United Kingdom");
    expect(standardizeCountry("uae")).toBe("United Arab Emirates");
  });

  it("prevents spreadsheet formula injection", () => {
    expect(sanitizeSpreadsheetCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(sanitizeSpreadsheetCell("+1234")).toBe("'+1234");
    expect(sanitizeSpreadsheetCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(sanitizeSpreadsheetCell("Normal Company")).toBe("Normal Company");
  });

  it("allows buyers without an email address and distinguishes employees at the same company", () => {
    const parsed = buyerInputSchema.safeParse({
      companyName: "Northstar Cloud",
      country: "usa",
      businessEmail: "",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      const dbValues = prepareBuyerDbValues(parsed.data);
      expect(dbValues.country).toBe("United States");
      expect(dbValues.businessEmail).toBeNull();
      expect(dbValues.verificationStatus).toBe("Pending");
    }

    const emp1 = buildDuplicateKeys({
      companyName: "Northstar Cloud",
      country: "United States",
      companyWebsite: "https://northstar.example.com",
      contactName: "Alice",
      businessEmail: "alice@northstar.example.com",
    });
    const emp2 = buildDuplicateKeys({
      companyName: "Northstar Cloud",
      country: "United States",
      companyWebsite: "https://northstar.example.com",
      contactName: "Bob",
      businessEmail: "bob@northstar.example.com",
    });
    expect(emp1.normalizedEmail).not.toBe(emp2.normalizedEmail);
    expect(emp1.domainContactKey).not.toBe(emp2.domainContactKey);
  });
});

describe("Spreadsheet import parsing, validation, and deduplication", () => {
  it("parses CSV, maps headers, detects duplicates, and flags invalid rows", async () => {
    const csv = [
      "Company Name,Country,Business Email,Contact Person Name,Company Website",
      "Valid Co,USA,valid@validco.example.com,Jane Doe,validco.example.com",
      "Valid Co,United States,second@validco.example.com,John Smith,validco.example.com",
      "Dup Co,UK,EXISTING@DUP.EXAMPLE.COM,Sam,dup.example.com",
      "Bad Email Co,Canada,not-an-email,Bob,bad.example.com",
      ",Germany,missingco@example.com,Hans,missing.example.com",
    ].join("\n");

    const parsed = await parseSpreadsheetBuffer(
      Buffer.from(csv, "utf-8"),
      "buyers.csv"
    );
    expect(parsed.fileType).toBe("csv");
    expect(parsed.rows).toHaveLength(5);

    const mapping = suggestColumnMapping(parsed.headers);
    expect(mapping["Company Name"]).toBe("companyName");
    expect(mapping["Business Email"]).toBe("businessEmail");

    const existingIndex: ExistingBuyerIndex = {
      byEmail: new Map([["existing@dup.example.com", "buyer-1"]]),
      byDomainContact: new Map(),
      byCompanyCountry: new Map(),
    };

    const validation = validateAndDetectDuplicates(
      parsed.rows,
      mapping,
      existingIndex,
      "csv"
    );
    expect(validation.summary.totalRecords).toBe(5);
    expect(validation.summary.validRecords).toBe(2); // Two distinct contacts at Valid Co both allowed
    expect(validation.summary.duplicateRecords).toBe(1);
    expect(validation.summary.invalidRecords).toBe(2);
    // Verification must remain Pending on import
    expect(validation.results[0].normalizedData?.verificationStatus).toBe(
      "Pending"
    );
  });

  it("parses Excel (.xlsx) workbooks cleanly", async () => {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet("Buyers");
    sheet.addRow(["Company Name", "Country", "Business Email"]);
    sheet.addRow(["Excel Co", "Germany", "hello@excelco.example.com"]);
    const buf = Buffer.from(await wb.xlsx.writeBuffer());

    const parsed = await parseSpreadsheetBuffer(buf, "upload.xlsx");
    expect(parsed.fileType).toBe("xlsx");
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]["Company Name"]).toBe("Excel Co");
  });
});

describe("Export generation (XLSX, CSV, JSON)", () => {
  const sampleBuyers: BuyerRecord[] = [
    {
      id: "00000000-0000-0000-0000-000000000001",
      userId: "00000000-0000-0000-0000-000000000099",
      companyName: "=InjectedCo",
      companyWebsite: "https://injected.example.com",
      normalizedDomain: "injected.example.com",
      industry: "Information Technology",
      companySize: "51-200",
      businessType: "B2B",
      country: "United States",
      state: "Texas",
      city: "Austin",
      companyLinkedin: null,
      contactName: "Claire Donovan",
      designation: "Hiring Manager",
      department: "Engineering",
      businessEmail: "claire@injected.example.com",
      normalizedEmail: "claire@injected.example.com",
      businessPhone: "+15125550101",
      professionalProfile: null,
      requirementTitle: "Full Stack Dev",
      requirementDescription: null,
      requiredSkills: "TypeScript",
      hiringType: "Contract",
      expectedBudget: "100000",
      currency: "USD",
      openings: 2,
      priority: "High",
      dataSource: "Manual Entry",
      sourceUrl: null,
      verificationStatus: "Pending",
      verificationEvidence: null,
      leadStatus: "New",
      tags: ["USA", "IT"],
      notes: null,
      createdAt: new Date("2026-12-17T00:00:00Z"),
      updatedAt: new Date("2026-12-17T00:00:00Z"),
    },
  ];

  it("generates XLSX, CSV (with formula escaping), and JSON buffers", async () => {
    expect(
      buildExportFilename({
        format: "xlsx",
        country: "United States",
        industry: "IT",
      })
    ).toMatch(/^LeadBridge_United_States_IT_Buyers_\d{4}-\d{2}-\d{2}\.xlsx$/);

    const xlsx = await generateExportBuffer({
      buyers: sampleBuyers,
      format: "xlsx",
      splitByCountry: true,
    });
    expect(xlsx.buffer.byteLength).toBeGreaterThan(1000);

    const csv = await generateExportBuffer({
      buyers: sampleBuyers,
      format: "csv",
    });
    const csvStr = csv.buffer.toString("utf-8");
    expect(csvStr).toContain("'=InjectedCo");
    expect(csvStr).toContain("'+15125550101");

    const json = await generateExportBuffer({
      buyers: sampleBuyers,
      format: "json",
    });
    const parsed = JSON.parse(json.buffer.toString("utf-8"));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].country).toBe("United States");
  });
});
