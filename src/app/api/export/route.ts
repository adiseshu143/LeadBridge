import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { EXPORT_FORMATS } from "@/constants/buyers";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { buyers, exportHistory, savedLists } from "@/lib/db/schema";
import {
  demoAddExportHistory,
  demoFilterBuyers,
  demoGetSavedListDetail,
} from "@/lib/demo/store";
import {
  buildExportFilename,
  generateExportBuffer,
} from "@/lib/export/generator";
import {
  jsonError,
  sanitizeErrorMessage,
  verifySameOrigin,
} from "@/lib/security/api-response";
import { logActivity } from "@/services/activity";
import { buildBuyerWhereClause } from "@/services/buyers";

const exportRequestSchema = z.object({
  format: z.enum(EXPORT_FORMATS).default("xlsx"),
  mode: z
    .enum([
      "all",
      "selected",
      "filtered",
      "country",
      "industry",
      "verified",
      "list",
      "date_range",
    ])
    .default("all"),
  ids: z.array(z.string().uuid()).optional(),
  countries: z.array(z.string()).optional(),
  country: z.string().optional(),
  industry: z.string().optional(),
  leadStatus: z.string().optional(),
  verificationStatus: z.string().optional(),
  listId: z.string().uuid().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  search: z.string().optional(),
  columns: z.array(z.string()).optional(),
  splitByCountry: z.boolean().optional(),
  previewOnly: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin.", 403);
    }
    const authResult = await requireApiUser();
    if (authResult.error || !authResult.user) {
      return jsonError(authResult.error || "Unauthorized", authResult.status);
    }

    const body = await request.json().catch(() => null);
    const parsed = exportRequestSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid export parameters.",
        400
      );
    }

    const data = parsed.data;
    const countries =
      data.countries && data.countries.length > 0
        ? data.countries
        : data.country && data.country !== "all"
          ? [data.country]
          : undefined;

    const verificationStatus =
      data.mode === "verified" ? "Verified" : data.verificationStatus;

    const useDemo = !isDatabaseConfigured() && isDemoModeEnabled();
    const filterPayload = {
      userId: authResult.user.id,
      ids: data.mode === "selected" ? data.ids : undefined,
      countries,
      industry: data.industry,
      leadStatus: data.leadStatus,
      verificationStatus,
      listId: data.mode === "list" ? data.listId : data.listId,
      dateFrom: data.dateFrom,
      dateTo: data.dateTo,
      search: data.search,
    };

    const db = useDemo ? null : getDb();
    const matchedBuyers = useDemo
      ? demoFilterBuyers(filterPayload)
      : await db!
          .select()
          .from(buyers)
          .where(buildBuyerWhereClause(filterPayload))
          .orderBy(desc(buyers.createdAt));

    if (data.previewOnly) {
      return NextResponse.json({
        success: true,
        data: {
          totalCount: matchedBuyers.length,
          preview: matchedBuyers.slice(0, 10),
        },
        message: `Found ${matchedBuyers.length} matching buyer(s).`,
      });
    }

    let listName: string | undefined;
    if (data.listId) {
      if (useDemo) {
        listName = demoGetSavedListDetail(authResult.user.id, data.listId)?.list.name;
      } else {
        const [list] = await db!
          .select({ name: savedLists.name })
          .from(savedLists)
          .where(
            and(
              eq(savedLists.id, data.listId),
              eq(savedLists.userId, authResult.user.id)
            )
          )
          .limit(1);
        listName = list?.name;
      }
    }

    const fileName = buildExportFilename({
      format: data.format,
      country: countries?.[0],
      industry: data.industry,
      listName,
    });

    const { buffer, contentType } = await generateExportBuffer({
      buyers: matchedBuyers,
      format: data.format,
      columns: data.columns,
      splitByCountry: data.splitByCountry,
    });

    const historyPayload = {
      userId: authResult.user.id,
      fileName,
      format: data.format,
      appliedFilters: {
        mode: data.mode,
        countries,
        industry: data.industry,
        leadStatus: data.leadStatus,
        verificationStatus,
        listId: data.listId,
        dateFrom: data.dateFrom,
        dateTo: data.dateTo,
      },
      selectedColumns: data.columns ?? [],
      recordCount: matchedBuyers.length,
    };

    if (useDemo) {
      demoAddExportHistory(historyPayload);
    } else {
      await db!.insert(exportHistory).values(historyPayload);
    }

    await logActivity({
      userId: authResult.user.id,
      activityType: "Buyers Exported",
      recordCount: matchedBuyers.length,
      description: `Exported ${matchedBuyers.length} buyer(s) to ${fileName}`,
      metadata: { format: data.format, fileName },
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "X-Export-Count": String(matchedBuyers.length),
      },
    });
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
