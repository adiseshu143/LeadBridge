import { NextRequest, NextResponse } from "next/server";
import { generateImportTemplateWorkbook } from "@/lib/import/parser";

export async function GET(request: NextRequest) {
  const format = request.nextUrl.searchParams.get("format") || "xlsx";

  if (format === "csv") {
    const headers = [
      "Company Name",
      "Country",
      "Company Website",
      "Industry",
      "Company Size",
      "Business Type",
      "State",
      "City",
      "Contact Person Name",
      "Designation",
      "Department",
      "Business Email",
      "Business Phone",
      "Requirement Title",
      "Hiring Type",
      "Priority",
      "Lead Status",
      "Tags",
      "Notes",
    ];
    const sampleRow = [
      "Northstar Talent Group (Example)",
      "United States",
      "https://northstartalent.example.com",
      "Recruitment and Staffing",
      "51-200",
      "B2B",
      "Texas",
      "Austin",
      "Claire Donovan",
      "Talent Acquisition Manager",
      "Human Resources",
      "claire.donovan@northstartalent.example.com",
      "+15125550142",
      "Senior Full-Stack Engineers",
      "Contract",
      "High",
      "New",
      '"IT, Staffing, USA"',
      "Sample template row — replace with your buyer records.",
    ];
    const csvContent = `\uFEFF${headers.join(",")}\n${sampleRow.join(",")}\n`;
    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="LeadBridge_Import_Template.csv"',
      },
    });
  }

  const buffer = await generateImportTemplateWorkbook();
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="LeadBridge_Import_Template.xlsx"',
    },
  });
}
