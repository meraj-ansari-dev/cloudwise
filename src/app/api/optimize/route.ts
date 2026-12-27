import { optimizeHybridPricing } from "@/features/optimization/engine";
import { optimizeRequestSchema } from "@/features/workload/schemas";
import {
  apiSuccess,
  apiValidationError,
  readJsonWithLimit,
} from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const parsedBody = await readJsonWithLimit(request);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = optimizeRequestSchema.safeParse(parsedBody.body);
  if (!validated.success) {
    return apiValidationError(validated.error);
  }

  const result = optimizeHybridPricing(
    validated.data.hourlyTraffic,
    validated.data.storageGb,
    validated.data.dataTransferGb
  );

  return apiSuccess(result);
}
