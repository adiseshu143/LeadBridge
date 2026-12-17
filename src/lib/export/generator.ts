import ExcelJS from "exceljs";
import Papa from "papaparse";
import { sanitizeSpreadsheetCell } from "@/lib/validations/cleaning";
import type { BuyerRecord, ExportFormat } from "@/types";

export const EXPORTABLE_COLUMNS: Array<{
  key: keyof BuyerRecord;
  label: string;
  width: number;
}> = [
  { key: "companyName", label: "Company Name", width: 28 },
  { key: "companyWebsite", label: "Company Website", width: 28 },
  { key: "industry", label: "Industry", width: 24 },
  { key: "companySize", label: "Company Size", width: 14 },
  { key: "businessType", label: "Business Type", width: 14 },
  { key: "country", label: "Country", width: 18 },
  { key: "state", label: "State / Region", width: 16 },
  { key: "city", label: "City", width: 16 },
  { key: "contactName", label: "Contact Person", width: 22 },
  { key: "designation", label: "Designation", width: 24 },
  { key: "department", label: "Department", width: 18 },
  { key: "businessEmail", label: "Business Email", width: 30 },
  { key: "businessPhone", label: "Business Phone", width: 18 },
  { key: "professionalProfile", label: "Professional Profile", width: 28 },
  { key: "companyLinkedin", label: "Company LinkedIn", width: 28 },
  { key: "requirementTitle", label: "Requirement Title", width: 28 },
  { key: "requirementDescription", label: "Requirement Description", width: 36 },
  { key: "requiredSkills", label: "Required Skills", width: 26 },
  { key: "hiringType", label: "Hiring Type", width: 16 },
  { key: "expectedBudget", label: "Expected Budget", width: 16 },
  { key: "currency", label: "Currency", width: 10 },
  { key: "openings", label: "Openings", width: 12 },
  { key: "priority", label: "Priority", width: 12 },
  { key: "dataSource", label: "Data Source", width: 16 },
  { key: "sourceUrl", label: "Source URL", width: 28 },
  { key: "verificationStatus", label: "Verification Status", width: 18 },
  { key: "leadStatus", label: "Lead Status", width: 15 },
  { key: "tags", label: "Tags", width: 22 },
  { key: "notes", label: "Notes", width: 32 },
  { key: "createdAt", label: "Created Date", width: 18 },
];

const COLUMN_MAP = new Map(EXPORTABLE_COLUMNS.map((c) => [c.key, c]));

function formatFieldValue(buyer: BuyerRecord, key: keyof BuyerRecord): string {
  const raw = buyer[key];
  if (raw === null || raw === undefined) return "";
  if (key === "tags" && Array.isArray(raw)) {
    return sanitizeSpreadsheetCell(raw.join(", "));
  }
  if ((key === "createdAt" || key === "updatedAt") && raw) {
    const date = raw instanceof Date ? raw : new Date(String(raw));
    return Number.isNaN(date.getTime())
      ? ""
      : date.toISOString().split("T")[0];
  }
  return sanitizeSpreadsheetCell(raw);
}

export function buildExportFilename(params: {
  format: ExportFormat;
  country?: string;
  industry?: string;
  listName?: string;
}): string {
  const sanitizePart = (s?: string) =>
    s
      ? s
          .trim()
          .replace(/[^a-zA-Z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "")
      : "";

  const parts = ["LeadBridge"];
  if (params.listName) parts.push(sanitizePart(params.listName));
  if (params.country && params.country !== "all")
    parts.push(sanitizePart(params.country));
  if (params.industry && params.industry !== "all")
    parts.push(sanitizePart(params.industry));
  parts.push("Buyers");
  parts.push(new Date().toISOString().split("T")[0]);

  return `${parts.filter(Boolean).join("_")}.${params.format}`;
}

function populateWorksheet(
  sheet: ExcelJS.Worksheet,
  buyersList: BuyerRecord[],
  selectedCols: Array<{ key: keyof BuyerRecord; label: string; width: number }>
) {
  sheet.columns = selectedCols.map((col) => ({
    header: col.label,
    key: String(col.key),
    width: col.width,
  }));

  sheet.views = [{ state: "frozen", ySplit: 1 }];

  const headerRow = sheet.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F172A" },
    };
    cell.font = {
      bold: true,
      color: { argb: "FFFFFFFF" },
      size: 11,
    };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = {
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  buyersList.forEach((buyer) => {
    const rowValues: Record<string, string | number> = {};
    for (const col of selectedCols) {
      if (col.key === "openings" && typeof buyer.openings === "number") {
        rowValues[String(col.key)] = buyer.openings;
      } else {
        rowValues[String(col.key)] = formatFieldValue(buyer, col.key);
      }
    }
    const addedRow = sheet.addRow(rowValues);
    addedRow.alignment = { vertical: "middle", horizontal: "left" };
  });

  // Ensure phone numbers are formatted strictly as text
  const phoneIdx = selectedCols.findIndex((c) => c.key === "businessPhone");
  if (phoneIdx !== -1) {
    sheet.getColumn(phoneIdx + 1).numFmt = "@";
  }

  if (selectedCols.length > 0) {
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: Math.max(1, buyersList.length + 1), column: selectedCols.length },
    };
  }
}

export async function generateExportBuffer(params: {
  buyers: BuyerRecord[];
  format: ExportFormat;
  columns?: string[];
  splitByCountry?: boolean;
}): Promise<{ buffer: Buffer; contentType: string }> {
  const chosenKeys =
    params.columns && params.columns.length > 0
      ? params.columns.filter((k): k is keyof BuyerRecord =>
          COLUMN_MAP.has(k as keyof BuyerRecord)
        )
      : EXPORTABLE_COLUMNS.slice(0, 14).map((c) => c.key);

  const selectedCols = chosenKeys
    .map((key) => COLUMN_MAP.get(key)!)
    .filter(Boolean);

  if (params.format === "json") {
    const records = params.buyers.map((buyer) => {
      const obj: Record<string, unknown> = {};
      for (const col of selectedCols) {
        obj[col.key] = buyer[col.key];
      }
      return obj;
    });
    return {
      buffer: Buffer.from(JSON.stringify(records, null, 2), "utf-8"),
      contentType: "application/json; charset=utf-8",
    };
  }

  if (params.format === "csv") {
    const rows = params.buyers.map((buyer) => {
      const obj: Record<string, string> = {};
      for (const col of selectedCols) {
        obj[col.label] = formatFieldValue(buyer, col.key);
      }
      return obj;
    });
    const csv = Papa.unparse(rows, {
      columns: selectedCols.map((c) => c.label),
    });
    return {
      buffer: Buffer.from("\uFEFF" + csv, "utf-8"),
      contentType: "text/csv; charset=utf-8",
    };
  }

  // Excel (.xlsx)
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "LeadBridge";
  workbook.created = new Date();

  if (params.splitByCountry && params.buyers.length > 0) {
    const byCountry = new Map<string, BuyerRecord[]>();
    for (const buyer of params.buyers) {
      const country = buyer.country || "Other";
      const list = byCountry.get(country) ?? [];
      list.push(buyer);
      byCountry.set(country, list);
    }

    const usedNames = new Set<string>();
    for (const [country, group] of byCountry.entries()) {
      let sheetName = country.replace(/[\\/*?:[\]]/g, "").slice(0, 28) || "Buyers";
      let counter = 2;
      while (usedNames.has(sheetName)) {
        sheetName = `${sheetName.slice(0, 24)}_${counter++}`;
      }
      usedNames.add(sheetName);
      const sheet = workbook.addWorksheet(sheetName);
      populateWorksheet(sheet, group, selectedCols);
    }
  } else {
    const sheet = workbook.addWorksheet("Buyers");
    populateWorksheet(sheet, params.buyers, selectedCols);
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
}
