import { Prisma } from "@prisma/client";
import { CALCULATION_CONFIG_VERSION } from "@/config/cloud.config";
import { runFullEstimate } from "@/features/cost-estimation/full-estimate";
import { isDatabaseConfigured, prisma } from "@/server/db";
import {
  apiError,
  apiSuccess,
  handleDatabaseError,
  isValidUuid,
} from "@/server/http";
import { mapScenarioRow } from "@/server/scenarios";
import type { ApplicationType, WorkloadInput } from "@/types/cloud.types";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return apiError(
      "Database is not configured. Set DATABASE_URL to duplicate scenarios.",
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

    const hourlyTraffic = Array.isArray(existing.hourlyTraffic)
      ? existing.hourlyTraffic.map((n) => Number(n) || 0)
      : Array(24).fill(0);

    const copyName = `${existing.scenarioName} (Copy)`.slice(0, 120);
    const workload: WorkloadInput = {
      scenarioName: copyName,
      applicationName: existing.applicationName,
      applicationType: existing.applicationType as ApplicationType,
      users: existing.users,
      storageGb: existing.storageGb,
      dataTransferGb: existing.dataTransferGb,
      requiresOsControl: existing.requiresOsControl,
      dataMustStayOnCampus: existing.dataMustStayOnCampus,
      suitableForSaas: existing.suitableForSaas,
      sharedAcrossInstitutions: existing.sharedAcrossInstitutions,
      cloudProcessingPermitted: existing.cloudProcessingPermitted,
      hourlyTraffic,
    };

    const results = runFullEstimate(workload);

    const duplicated = await prisma.scenario.create({
      data: {
        scenarioName: copyName,
        applicationName: existing.applicationName,
        applicationType: existing.applicationType,
        users: existing.users,
        storageGb: existing.storageGb,
        dataTransferGb: existing.dataTransferGb,
        requiresOsControl: existing.requiresOsControl,
        dataMustStayOnCampus: existing.dataMustStayOnCampus,
        suitableForSaas: existing.suitableForSaas,
        sharedAcrossInstitutions: existing.sharedAcrossInstitutions,
        cloudProcessingPermitted: existing.cloudProcessingPermitted,
        hourlyTraffic,
        configVersion: CALCULATION_CONFIG_VERSION,
        results: results as unknown as Prisma.InputJsonValue,
        isPublic: existing.isPublic,
        ownerTokenHash: null,
      },
    });

    return apiSuccess(mapScenarioRow(duplicated), 201);
  } catch (error) {
    return handleDatabaseError(error);
  }
}
