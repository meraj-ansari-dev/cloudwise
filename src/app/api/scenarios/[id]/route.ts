import { isDatabaseConfigured, prisma } from "@/server/db";
import {
  apiError,
  apiSuccess,
  handleDatabaseError,
  isValidUuid,
  verifyOwnerPin,
} from "@/server/http";
import { mapScenarioRow } from "@/server/scenarios";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return apiError(
      "Database is not configured. Set DATABASE_URL to view saved scenarios.",
      503
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("Invalid scenario identifier format.", 400);
  }

  try {
    const row = await prisma.scenario.findUnique({ where: { id } });
    if (!row) {
      return apiError("Scenario not found.", 404);
    }
    return apiSuccess(mapScenarioRow(row));
  } catch (error) {
    return handleDatabaseError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return apiError(
      "Database is not configured. Set DATABASE_URL to delete scenarios.",
      503
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("Invalid scenario identifier format.", 400);
  }

  try {
    const existing = await prisma.scenario.findUnique({ where: { id } });
    if (!existing) {
      return apiError("Scenario not found.", 404);
    }

    // Require matching owner PIN if the scenario was saved with ownership protection.
    // Scenarios saved without a PIN cannot be deleted via public anonymous DELETE
    // to prevent accidental or unauthorized deletion of shared hackathon scenarios.
    const providedPin = request.headers.get("x-owner-pin")?.trim() ?? "";
    if (!existing.ownerTokenHash) {
      return apiError(
        "This scenario has no owner PIN set and is protected from anonymous deletion.",
        403
      );
    }
    if (!providedPin || !verifyOwnerPin(providedPin, existing.ownerTokenHash)) {
      return apiError("Invalid or missing owner PIN for this scenario.", 403);
    }

    await prisma.scenario.delete({ where: { id } });
    return apiSuccess({ deleted: true, id });
  } catch (error) {
    return handleDatabaseError(error);
  }
}
