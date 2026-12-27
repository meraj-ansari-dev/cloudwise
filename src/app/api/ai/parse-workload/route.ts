import {
  aiParseRequestSchema,
  aiParsedWorkloadSchema,
} from "@/features/workload/schemas";
import {
  apiError,
  apiSuccess,
  apiValidationError,
  readJsonWithLimit,
} from "@/server/http";

export const dynamic = "force-dynamic";

/**
 * Optional Natural-Language Workload Assistant using Hugging Face free-tier Inference API.
 * Strictly server-side API key usage; core CloudWise functionality does NOT depend on this route.
 */
export async function POST(request: Request) {
  const parsedBody = await readJsonWithLimit(request);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = aiParseRequestSchema.safeParse(parsedBody.body);
  if (!validated.success) {
    return apiValidationError(validated.error);
  }

  const apiKey = process.env.HUGGINGFACE_API_KEY?.trim();
  if (!apiKey) {
    return apiError(
      "AI assistant is optional and currently unconfigured (missing HUGGINGFACE_API_KEY). Use the manual workload form or traffic templates.",
      503
    );
  }

  const model =
    process.env.HUGGINGFACE_MODEL?.trim() || "meta-llama/Llama-3.2-3B-Instruct";

  const systemPrompt = `You extract structured cloud workload JSON from a user's description.
Return ONLY a valid JSON object matching this exact structure (no markdown fences):
{
  "workload": {
    "scenarioName": string,
    "applicationName": string,
    "applicationType": "College ERP" | "Food Delivery Application" | "E-commerce Platform" | "Learning Management System" | "Healthcare Portal" | "Streaming Platform" | "Startup Website" | "Constant Traffic" | "Custom Workload",
    "users": number,
    "storageGb": number,
    "dataTransferGb": number,
    "requiresOsControl": boolean,
    "dataMustStayOnCampus": boolean,
    "suitableForSaas": boolean,
    "sharedAcrossInstitutions": boolean,
    "cloudProcessingPermitted": boolean,
    "hourlyTraffic": number[24]
  },
  "estimatedFields": string[],
  "explanation": string
}
Rules:
- Put ANY numerical field you had to guess/estimate inside "estimatedFields".
- Never fabricate requirements as verified facts.`;

  try {
    const response = await fetch(
      `https://router.huggingface.co/v1/chat/completions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: validated.data.description },
          ],
          temperature: 0.1,
          max_tokens: 700,
        }),
      }
    );

    if (!response.ok) {
      return apiError(
        `Upstream AI service returned status ${response.status}. Please use the manual form.`,
        502
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = payload.choices?.[0]?.message?.content?.trim() ?? "";
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return apiError("AI did not return valid JSON. Please use the manual form.", 502);
    }

    const candidate = JSON.parse(jsonMatch[0]);
    const checked = aiParsedWorkloadSchema.safeParse(candidate);
    if (!checked.success) {
      return apiError(
        "AI output failed Zod validation. Please enter values manually.",
        502,
        checked.error.flatten()
      );
    }

    return apiSuccess(checked.data);
  } catch (error) {
    console.error("[CloudWise AI Parse Error]", error);
    return apiError(
      "Could not reach the optional AI assistant. Continue with the manual form.",
      502
    );
  }
}
