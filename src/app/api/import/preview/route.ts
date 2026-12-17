import { NextRequest } from "next/server";
import { requireApiUser } from "@/lib/auth/session";
import {
  type ColumnMapping,
  parseSpreadsheetBuffer,
  suggestColumnMapping,
  validateAndDetectDuplicates,
} from "@/lib/import/parser";
import {
  jsonError,
  jsonSuccess,
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_ROWS,
  sanitizeErrorMessage,
  verifySameOrigin,
} from "@/lib/security/api-response";
import { buildUserBuyerDuplicateIndex } from "@/services/buyers";

export async function POST(request: NextRequest) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin.", 403);
    }
    const authResult = await requireApiUser();
    if (authResult.error || !authResult.user) {
      return jsonError(authResult.error || "Unauthorized", authResult.status);
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return jsonError("Please upload a valid .xlsx or .csv file.", 400);
    }

    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith(".xlsx") && !lowerName.endsWith(".csv")) {
      return jsonError(
        "Unsupported file format. Please upload a .xlsx or .csv file.",
        400
      );
    }

    if (file.size === 0) {
      return jsonError("The uploaded file is empty.", 400);
    }
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      return jsonError(
        "File size exceeds the 4 MB upload limit. Please split large files into smaller batches.",
        413
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseSpreadsheetBuffer(buffer, file.name);

    if (parsed.rows.length === 0) {
      return jsonError("No data rows found in the uploaded file.", 400);
    }
    if (parsed.rows.length > MAX_IMPORT_ROWS) {
      return jsonError(
        `File contains ${parsed.rows.length} rows, exceeding the ${MAX_IMPORT_ROWS} row limit per import.`,
        413
      );
    }

    let mapping: ColumnMapping = suggestColumnMapping(parsed.headers);
    const mappingRaw = formData.get("mapping");
    if (typeof mappingRaw === "string" && mappingRaw.trim()) {
      try {
        mapping = JSON.parse(mappingRaw) as ColumnMapping;
      } catch {
        return jsonError("Invalid column mapping JSON.", 400);
      }
    }

    const existingIndex = await buildUserBuyerDuplicateIndex(authResult.user.id);
    const validation = validateAndDetectDuplicates(
      parsed.rows,
      mapping,
      existingIndex,
      parsed.fileType
    );

    return jsonSuccess(
      {
        fileName: file.name,
        fileType: parsed.fileType,
        headers: parsed.headers,
        mapping,
        previewRows: parsed.rows.slice(0, 10),
        results: validation.results,
        summary: validation.summary,
      },
      "File parsed and validated for preview."
    );
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 400);
  }
}
