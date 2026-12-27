import { Prisma } from "@prisma/client";
import { CALCULATION_CONFIG_VERSION } from "@/config/cloud.config";
import { runFullEstimate } from "@/features/cost-estimation/full-estimate";
import { saveScenarioSchema } from "@/features/workload/schemas";
import { isDatabaseConfigured, prisma } from "@/server/db";
import {
  apiError,
  apiSuccess,
  apiValidationError,
  handleDatabaseError,
  hashOwnerPin,
  readJsonWithLimit,
} from "@/server/http";
import { mapScenarioRow } from "@/server/scenarios";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) {
    return apiError(
      "Database is not configured. Set DATABASE_URL to enable saved scenarios.",
      503
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim() ?? "";
    const appType = searchParams.get("type")?.trim() ?? "";

    const where: Prisma.ScenarioWhereInput = {
      isPublic: true,
      ...(query
        ? {
            OR: [
              { scenarioName: { contains: query, mode: "insensitive" } },
              { applicationName: { contains: query, mode: "insensitive" } },
              { applicationType: { contains: query, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(appType && appType !== "all" ? { applicationType: appType } : {}),
    };

    const rows = await prisma.scenario.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return apiSuccess(rows.map(mapScenarioRow));
  } catch (error) {
    return handleDatabaseError(error);
  }
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return apiError(
      "Database is not configured. Set DATABASE_URL for Neon PostgreSQL to save scenarios.",
      503
    );
  }

  const parsedBody = await readJsonWithLimit(request);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = saveScenarioSchema.safeParse(parsedBody.body);
  if (!validated.success) {
    return apiValidationError(validated.error);
  }

  const { workload, breakEvenMonths, isPublic, ownerPin } = validated.data;
  const results = runFullEstimate(workload, { breakEvenMonths });

  try {
    const created = await prisma.scenario.create({
      data: {
        scenarioName: workload.scenarioName,
        applicationName: workload.applicationName,
        applicationType: workload.applicationType,
        users: workload.users,
        storageGb: workload.storageGb,
        dataTransferGb: workload.dataTransferGb,
        requiresOsControl: workload.requiresOsControl,
        dataMustStayOnCampus: workload.dataMustStayOnCampus,
        suitableForSaas: workload.suitableForSaas,
        sharedAcrossInstitutions: workload.sharedAcrossInstitutions,
        cloudProcessingPermitted: workload.cloudProcessingPermitted,
        hourlyTraffic: workload.hourlyTraffic,
        configVersion: CALCULATION_CONFIG_VERSION,
        results: results as unknown as Prisma.InputJsonValue,
        isPublic,
        ownerTokenHash: ownerPin ? hashOwnerPin(ownerPin) : null,
      },
    });

    return apiSuccess(mapScenarioRow(created), 201);
  } catch (error) {
    return handleDatabaseError(error);
  }
}
