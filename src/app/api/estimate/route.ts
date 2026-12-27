import { runFullEstimate } from "@/features/cost-estimation/full-estimate";
import { estimateRequestSchema } from "@/features/workload/schemas";
import {
  apiSuccess,
  apiValidationError,
  readJsonWithLimit,
} from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const parsedBody = await readJsonWithLimit(request);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = estimateRequestSchema.safeParse(parsedBody.body);
  if (!validated.success) {
    return apiValidationError(validated.error);
  }

  const { breakEvenMonths, simulationTarget, ...workload } = validated.data;
  const result = runFullEstimate(workload, {
    breakEvenMonths,
    simulationTarget,
  });

  return apiSuccess(result);
}
