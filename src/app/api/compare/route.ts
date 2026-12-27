import { runFullEstimate } from "@/features/cost-estimation/full-estimate";
import { buildScenarioComparison } from "@/features/scenarios/comparison";
import { compareRequestSchema } from "@/features/workload/schemas";
import { isDatabaseConfigured, prisma } from "@/server/db";
import {
  apiError,
  apiSuccess,
  apiValidationError,
  handleDatabaseError,
  readJsonWithLimit,
} from "@/server/http";
import type { FullEstimateResult } from "@/types/cloud.types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const parsedBody = await readJsonWithLimit(request);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = compareRequestSchema.safeParse(parsedBody.body);
  if (!validated.success) {
    return apiValidationError(validated.error);
  }

  const { scenarioAId, scenarioBId, workloadA, workloadB } = validated.data;

  try {
    let resultA: FullEstimateResult;
    let resultB: FullEstimateResult;

    if (scenarioAId && scenarioBId) {
      if (!isDatabaseConfigured()) {
        return apiError(
          "Database is not configured. Provide workloadA and workloadB JSON or set DATABASE_URL.",
          503
        );
      }

      const [rowA, rowB] = await Promise.all([
        prisma.scenario.findUnique({ where: { id: scenarioAId } }),
        prisma.scenario.findUnique({ where: { id: scenarioBId } }),
      ]);

      if (!rowA || !rowB) {
        return apiError("One or both scenarios were not found.", 404);
      }

      resultA = rowA.results as unknown as FullEstimateResult;
      resultB = rowB.results as unknown as FullEstimateResult;
    } else if (workloadA && workloadB) {
      resultA = runFullEstimate(workloadA);
      resultB = runFullEstimate(workloadB);
    } else {
      return apiError("Invalid comparison request.", 400);
    }

    const comparison = buildScenarioComparison(resultA, resultB);
    return apiSuccess(comparison);
  } catch (error) {
    return handleDatabaseError(error);
  }
}
