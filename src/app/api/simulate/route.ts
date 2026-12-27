import { simulateElasticity } from "@/features/elasticity/engine";
import { simulateRequestSchema } from "@/features/workload/schemas";
import {
  apiSuccess,
  apiValidationError,
  readJsonWithLimit,
} from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const parsedBody = await readJsonWithLimit(request);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = simulateRequestSchema.safeParse(parsedBody.body);
  if (!validated.success) {
    return apiValidationError(validated.error);
  }

  const result = simulateElasticity(
    validated.data.hourlyTraffic,
    validated.data.target,
    validated.data.storageGb,
    validated.data.dataTransferGb
  );

  return apiSuccess(result);
}
