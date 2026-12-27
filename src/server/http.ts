import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import { CLOUD_CONFIG } from "@/config/cloud.config";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export function hashOwnerPin(pin: string): string {
  return crypto.createHash("sha256").update(pin.trim()).digest("hex");
}

export function verifyOwnerPin(pin: string, expectedHash: string): boolean {
  const actualHash = hashOwnerPin(pin);
  const a = Buffer.from(actualHash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function apiError(
  message: string,
  status = 400,
  details?: unknown
): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: {
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}

export function apiValidationError(error: ZodError): NextResponse {
  return apiError("Validation failed", 400, error.flatten());
}

export function apiSuccess<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ ok: true, data }, { status });
}

export async function readJsonWithLimit(
  request: Request,
  maxBytes: number = CLOUD_CONFIG.parameters.maxPayloadBytes
): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse }> {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const size = Number(contentLength);
    if (Number.isFinite(size) && size > maxBytes) {
      return {
        ok: false,
        response: apiError(
          `Request payload too large (max ${Math.round(maxBytes / 1024)} KB).`,
          413
        ),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: apiError("Unable to read request body.", 400),
    };
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    return {
      ok: false,
      response: apiError(
        `Request payload too large (max ${Math.round(maxBytes / 1024)} KB).`,
        413
      ),
    };
  }

  if (!rawText.trim()) {
    return {
      ok: false,
      response: apiError("Request body cannot be empty.", 400),
    };
  }

  try {
    return { ok: true, body: JSON.parse(rawText) };
  } catch {
    return {
      ok: false,
      response: apiError("Invalid JSON payload.", 400),
    };
  }
}

export function handleDatabaseError(error: unknown): NextResponse {
  console.error("[CloudWise DB Error]", error);
  const msg = error instanceof Error ? error.message : "Database error";
  if (msg.includes("Can't reach database") || msg.includes("ECONNREFUSED")) {
    return apiError(
      "Database is currently unreachable. Configure DATABASE_URL for Neon PostgreSQL.",
      503
    );
  }
  return apiError("A database error occurred while processing the request.", 500);
}
