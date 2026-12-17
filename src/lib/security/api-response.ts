import { NextRequest, NextResponse } from "next/server";

export function jsonSuccess<T>(
  data: T,
  message = "Operation successful",
  status = 200
) {
  return NextResponse.json(
    {
      success: true,
      data,
      message,
    },
    { status }
  );
}

export function jsonError(
  message: string,
  status = 400,
  details?: unknown
) {
  return NextResponse.json(
    {
      success: false,
      data: details ?? null,
      message,
    },
    { status }
  );
}

/**
 * Validates same-origin requests on state-changing mutations to mitigate CSRF.
 */
export function verifySameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // Same-origin server/fetch requests may omit Origin
  const host = request.headers.get("host");
  if (!host) return false;
  try {
    const originUrl = new URL(origin);
    return originUrl.host === host;
  } catch {
    return false;
  }
}

export function sanitizeErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    const msg = error.message;
    // Never leak connection strings or secrets
    if (
      msg.includes("postgres://") ||
      msg.includes("postgresql://") ||
      msg.includes("AUTH_SECRET") ||
      msg.includes("API_KEY")
    ) {
      return "An internal configuration or database error occurred.";
    }
    return msg;
  }
  return "An unexpected error occurred.";
}

export const MAX_JSON_BODY_BYTES = 1024 * 1024; // 1 MB
export const MAX_IMPORT_FILE_BYTES = 4 * 1024 * 1024; // 4 MB (Vercel Serverless safe)
export const MAX_IMPORT_ROWS = 5000;
