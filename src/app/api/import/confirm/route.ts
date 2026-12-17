import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { buyers, importHistory } from "@/lib/db/schema";
import {
  demoAddImportHistory,
  demoCreateBuyer,
  demoUpdateBuyer,
} from "@/lib/demo/store";
import {
  type ColumnMapping,
  parseSpreadsheetBuffer,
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
import { prepareBuyerDbValues } from "@/lib/validations/buyer";
import { logActivity } from "@/services/activity";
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
      return jsonError("File is required for import.", 400);
    }
    if (file.size === 0 || file.size > MAX_IMPORT_FILE_BYTES) {
      return jsonError("File is empty or exceeds the 4 MB limit.", 400);
    }

    const mappingRaw = formData.get("mapping");
    if (typeof mappingRaw !== "string" || !mappingRaw.trim()) {
      return jsonError("Column mapping is required.", 400);
    }
    const mapping = JSON.parse(mappingRaw) as ColumnMapping;

    const strategy = String(formData.get("duplicateStrategy") || "skip");
    if (!["skip", "update", "manual"].includes(strategy)) {
      return jsonError("Invalid duplicate handling strategy.", 400);
    }

    const manualRowsRaw = formData.get("manualRows");
    const manualApprovedRows = new Set<number>(
      typeof manualRowsRaw === "string" && manualRowsRaw.trim()
        ? (JSON.parse(manualRowsRaw) as number[])
        : []
    );

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseSpreadsheetBuffer(buffer, file.name);
    if (parsed.rows.length > MAX_IMPORT_ROWS) {
      return jsonError(`Maximum ${MAX_IMPORT_ROWS} rows per import.`, 413);
    }

    const existingIndex = await buildUserBuyerDuplicateIndex(authResult.user.id);
    const validation = validateAndDetectDuplicates(
      parsed.rows,
      mapping,
      existingIndex,
      parsed.fileType
    );

    const useDemo = !isDatabaseConfigured() && isDemoModeEnabled();
    const db = useDemo ? null : getDb();
    let importedRecords = 0;
    let failedRecords = validation.summary.invalidRecords;
    const errorRows: Array<{
      row: number;
      reason: string;
      raw: Record<string, string>;
    }> = [];

    for (const item of validation.results) {
      if (item.status === "invalid") {
        errorRows.push({
          row: item.rowNumber,
          reason: item.errors.join("; "),
          raw: item.raw,
        });
      }
    }

    const rowsToInsert: Array<{
      rowNumber: number;
      raw: Record<string, string>;
      values: ReturnType<typeof prepareBuyerDbValues> & { userId: string };
    }> = [];

    for (const item of validation.results) {
      if (!item.normalizedData) continue;

      if (item.status === "valid") {
        rowsToInsert.push({
          rowNumber: item.rowNumber,
          raw: item.raw,
          values: {
            ...prepareBuyerDbValues(item.normalizedData),
            userId: authResult.user.id,
          },
        });
      } else if (item.status === "duplicate") {
        if (strategy === "skip") {
          continue;
        }
        if (strategy === "manual" && !manualApprovedRows.has(item.rowNumber)) {
          continue;
        }

        if (item.matchedBuyerId) {
          // Update only when user explicitly selected Update Existing or approved in Manual Review
          try {
            const dbValues = prepareBuyerDbValues(item.normalizedData);
            if (useDemo) {
              demoUpdateBuyer(authResult.user.id, item.matchedBuyerId, {
                companyName: dbValues.companyName,
                companyWebsite: dbValues.companyWebsite,
                normalizedDomain: dbValues.normalizedDomain,
                industry: dbValues.industry,
                companySize: dbValues.companySize,
                businessType: dbValues.businessType,
                country: dbValues.country,
                state: dbValues.state,
                city: dbValues.city,
                contactName: dbValues.contactName,
                designation: dbValues.designation,
                department: dbValues.department,
                businessPhone: dbValues.businessPhone,
                requirementTitle: dbValues.requirementTitle,
                notes: dbValues.notes,
              });
            } else {
              await db!
                .update(buyers)
                .set({
                  companyName: dbValues.companyName,
                  companyWebsite: dbValues.companyWebsite ?? undefined,
                  normalizedDomain: dbValues.normalizedDomain ?? undefined,
                  industry: dbValues.industry ?? undefined,
                  companySize: dbValues.companySize ?? undefined,
                  businessType: dbValues.businessType ?? undefined,
                  country: dbValues.country,
                  state: dbValues.state ?? undefined,
                  city: dbValues.city ?? undefined,
                  contactName: dbValues.contactName ?? undefined,
                  designation: dbValues.designation ?? undefined,
                  department: dbValues.department ?? undefined,
                  businessPhone: dbValues.businessPhone ?? undefined,
                  requirementTitle: dbValues.requirementTitle ?? undefined,
                  notes: dbValues.notes ?? undefined,
                  updatedAt: new Date(),
                })
                .where(
                  and(
                    eq(buyers.id, item.matchedBuyerId),
                    eq(buyers.userId, authResult.user.id)
                  )
                );
            }
            importedRecords += 1;
          } catch (err) {
            failedRecords += 1;
            errorRows.push({
              row: item.rowNumber,
              reason: sanitizeErrorMessage(err),
              raw: item.raw,
            });
          }
        } else if (strategy === "manual" && manualApprovedRows.has(item.rowNumber)) {
          // In-file possible duplicate approved manually without email conflict
          rowsToInsert.push({
            rowNumber: item.rowNumber,
            raw: item.raw,
            values: {
              ...prepareBuyerDbValues(item.normalizedData),
              userId: authResult.user.id,
            },
          });
        }
      }
    }

    if (useDemo) {
      for (const entry of rowsToInsert) {
        demoCreateBuyer(authResult.user.id, entry.values);
        importedRecords += 1;
      }
    } else {
      // Batch insert valid rows in chunks of 100
      const BATCH_SIZE = 100;
      for (let i = 0; i < rowsToInsert.length; i += BATCH_SIZE) {
        const batch = rowsToInsert.slice(i, i + BATCH_SIZE);
        try {
          await db!.insert(buyers).values(batch.map((b) => b.values));
          importedRecords += batch.length;
        } catch {
          // Fallback row-by-row on batch conflict so valid rows still succeed
          for (const entry of batch) {
            try {
              await db!.insert(buyers).values(entry.values);
              importedRecords += 1;
            } catch (rowErr) {
              failedRecords += 1;
              errorRows.push({
                row: entry.rowNumber,
                reason: sanitizeErrorMessage(rowErr),
                raw: entry.raw,
              });
            }
          }
        }
      }
    }

    const status =
      importedRecords === 0 && failedRecords > 0
        ? "failed"
        : failedRecords > 0
          ? "partial"
          : "completed";

    const historyRecord = useDemo
      ? demoAddImportHistory({
          userId: authResult.user.id,
          fileName: file.name,
          fileType: parsed.fileType,
          totalRecords: validation.summary.totalRecords,
          validRecords: validation.summary.validRecords,
          invalidRecords: validation.summary.invalidRecords,
          duplicateRecords: validation.summary.duplicateRecords,
          importedRecords,
          failedRecords,
          duplicateStrategy: strategy,
          status,
          errorSummary: errorRows.slice(0, 200).map((e) => ({
            row: e.row,
            reason: e.reason,
          })),
        })
      : (
          await db!
            .insert(importHistory)
            .values({
              userId: authResult.user.id,
              fileName: file.name,
              fileType: parsed.fileType,
              totalRecords: validation.summary.totalRecords,
              validRecords: validation.summary.validRecords,
              invalidRecords: validation.summary.invalidRecords,
              duplicateRecords: validation.summary.duplicateRecords,
              importedRecords,
              failedRecords,
              duplicateStrategy: strategy,
              status,
              errorSummary: errorRows.slice(0, 200).map((e) => ({
                row: e.row,
                reason: e.reason,
              })),
            })
            .returning()
        )[0];

    await logActivity({
      userId: authResult.user.id,
      activityType: "Buyers Imported",
      recordCount: importedRecords,
      description: `Imported ${importedRecords} buyer(s) from ${file.name} (${validation.summary.duplicateRecords} duplicates, ${failedRecords} failed)`,
      metadata: {
        importId: historyRecord.id,
        fileName: file.name,
        strategy,
      },
    });

    return jsonSuccess(
      {
        importId: historyRecord.id,
        totalRecords: validation.summary.totalRecords,
        validRecords: validation.summary.validRecords,
        invalidRecords: validation.summary.invalidRecords,
        duplicateRecords: validation.summary.duplicateRecords,
        importedRecords,
        failedRecords,
        errorRows,
      },
      `Import completed: ${importedRecords} record(s) saved.`
    );
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
