import ExcelJS from "exceljs";
import fs from "fs";
import path from "path";

async function createSampleExcel() {
  const outDir = path.join(process.cwd(), "samples");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "LeadBridge_Sample_Import.xlsx");

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "LeadBridge QA";
  const sheet = workbook.addWorksheet("Sample Buyers");

  sheet.columns = [
    { header: "Company Name", key: "companyName", width: 28 },
    { header: "Country", key: "country", width: 18 },
    { header: "Company Website", key: "companyWebsite", width: 30 },
    { header: "Industry", key: "industry", width: 24 },
    { header: "Contact Person Name", key: "contactName", width: 22 },
    { header: "Designation", key: "designation", width: 24 },
    { header: "Business Email", key: "businessEmail", width: 32 },
    { header: "Business Phone", key: "businessPhone", width: 18 },
    { header: "Requirement Title", key: "requirementTitle", width: 28 },
  ];

  const rows = [
    // Valid rows
    {
      companyName: "Aurora Tech Staffing",
      country: "USA",
      companyWebsite: "auroratech.example.com",
      industry: "Recruitment and Staffing",
      contactName: "Rachel Green",
      designation: "Talent Acquisition Manager",
      businessEmail: "rachel.green@auroratech.example.com",
      businessPhone: "+14155550171",
      requirementTitle: "Cloud DevOps Engineers",
    },
    {
      companyName: "Aurora Tech Staffing",
      country: "United States",
      companyWebsite: "https://auroratech.example.com",
      industry: "Recruitment and Staffing",
      contactName: "Marcus Cole",
      designation: "HR Manager",
      businessEmail: "marcus.cole@auroratech.example.com",
      businessPhone: "+14155550172",
      requirementTitle: "Frontend React Leads",
    },
    {
      companyName: "Kensington BioLabs",
      country: "UK",
      companyWebsite: "https://kensingtonbio.example.com",
      industry: "Healthcare",
      contactName: "Eleanor Shaw",
      designation: "Director",
      businessEmail: "eleanor.shaw@kensingtonbio.example.com",
      businessPhone: "+442079460288",
      requirementTitle: "Clinical Data Specialists",
    },
    // Duplicate row (identical normalized email as row 2)
    {
      companyName: "Aurora Tech Staffing Inc.",
      country: "United States",
      companyWebsite: "https://auroratech.example.com",
      industry: "Recruitment and Staffing",
      contactName: "Rachel Green",
      designation: "Talent Acquisition Manager",
      businessEmail: "RACHEL.GREEN@AURORATECH.EXAMPLE.COM",
      businessPhone: "+14155550171",
      requirementTitle: "Duplicate Email Test",
    },
    // Invalid email address
    {
      companyName: "Broken Email Corp",
      country: "Canada",
      companyWebsite: "https://brokenemail.example.com",
      industry: "Information Technology",
      contactName: "Sam Taylor",
      designation: "CTO",
      businessEmail: "not-a-valid-email",
      businessPhone: "+14165550188",
      requirementTitle: "QA Automation",
    },
    // Missing company name
    {
      companyName: "",
      country: "Germany",
      companyWebsite: "https://missingcompany.example.com",
      industry: "Engineering",
      contactName: "Karl Meyer",
      designation: "Hiring Manager",
      businessEmail: "karl@missingcompany.example.com",
      businessPhone: "+49895550199",
      requirementTitle: "Missing Company Test",
    },
    // Missing country
    {
      companyName: "No Country Logistics",
      country: "",
      companyWebsite: "https://nocountry.example.com",
      industry: "Logistics",
      contactName: "Liam Reid",
      designation: "Procurement Manager",
      businessEmail: "liam@nocountry.example.com",
      businessPhone: "+6125550144",
      requirementTitle: "Missing Country Test",
    },
  ];

  rows.forEach((r) => sheet.addRow(r));
  await workbook.xlsx.writeFile(outPath);
  console.log(`Created sample Excel import file at ${outPath}`);
}

createSampleExcel().catch((err) => {
  console.error(err);
  process.exit(1);
});
