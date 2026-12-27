import { z } from "zod";
import type { ApplicationType, WorkloadInput } from "@/types/cloud.types";

export const APPLICATION_TYPES: readonly ApplicationType[] = [
  "College ERP",
  "Food Delivery Application",
  "E-commerce Platform",
  "Learning Management System",
  "Healthcare Portal",
  "Streaming Platform",
  "Startup Website",
  "Constant Traffic",
  "Custom Workload",
] as const;

export const hourlyTrafficSchema = z
  .array(
    z
      .number({ invalid_type_error: "Traffic value must be a number" })
      .finite("Traffic must be finite")
      .min(0, "Traffic cannot be negative")
      .max(1_000_000, "Traffic exceeds supported range (1,000,000 req/s)")
  )
  .length(24, "Exactly 24 hourly traffic values are required (hour 0 to 23)");

export const workloadInputSchema = z.object({
  scenarioName: z
    .string()
    .trim()
    .min(2, "Scenario name must be at least 2 characters")
    .max(120, "Scenario name must be 120 characters or fewer"),
  applicationName: z
    .string()
    .trim()
    .min(2, "Application name must be at least 2 characters")
    .max(120, "Application name must be 120 characters or fewer"),
  applicationType: z.enum([
    "College ERP",
    "Food Delivery Application",
    "E-commerce Platform",
    "Learning Management System",
    "Healthcare Portal",
    "Streaming Platform",
    "Startup Website",
    "Constant Traffic",
    "Custom Workload",
  ]),
  users: z
    .number({ invalid_type_error: "Users must be a number" })
    .int("Number of users must be a whole number")
    .min(1, "At least 1 user is required")
    .max(10_000_000, "Users exceeds supported range"),
  storageGb: z
    .number({ invalid_type_error: "Storage must be a number" })
    .finite("Storage must be finite")
    .min(0, "Storage cannot be negative")
    .max(10_000_000, "Storage exceeds supported range"),
  dataTransferGb: z
    .number({ invalid_type_error: "Data transfer must be a number" })
    .finite("Data transfer must be finite")
    .min(0, "Data transfer cannot be negative")
    .max(10_000_000, "Data transfer exceeds supported range"),
  requiresOsControl: z.boolean(),
  dataMustStayOnCampus: z.boolean(),
  suitableForSaas: z.boolean().default(false),
  sharedAcrossInstitutions: z.boolean().default(false),
  cloudProcessingPermitted: z.boolean().default(false),
  hourlyTraffic: hourlyTrafficSchema,
});

export type ValidatedWorkloadInput = z.infer<typeof workloadInputSchema>;

export const estimateRequestSchema = workloadInputSchema.extend({
  breakEvenMonths: z.number().int().min(1).max(120).optional(),
  simulationTarget: z.enum(["small", "medium", "large", "paas"]).optional(),
});

export const simulateRequestSchema = z.object({
  hourlyTraffic: hourlyTrafficSchema,
  target: z.enum(["small", "medium", "large", "paas"]).default("small"),
  storageGb: z.number().min(0).default(0),
  dataTransferGb: z.number().min(0).default(0),
});

export const optimizeRequestSchema = z.object({
  hourlyTraffic: hourlyTrafficSchema,
  storageGb: z.number().min(0).default(0),
  dataTransferGb: z.number().min(0).default(0),
});

export const breakEvenRequestSchema = z.object({
  cloudMonthlyCostInr: z.number().min(0, "Cloud monthly cost cannot be negative"),
  cloudOptionName: z.string().trim().min(1).max(80).default("Recommended Cloud"),
  cloudOptionKey: z
    .enum(["iaas-on-demand", "iaas-reserved", "paas", "saas", "on-premise"])
    .default("paas"),
  hourlyTraffic: hourlyTrafficSchema,
  months: z.number().int().min(1).max(120).default(36),
});

export const compareRequestSchema = z
  .object({
    scenarioAId: z.string().uuid().optional(),
    scenarioBId: z.string().uuid().optional(),
    workloadA: workloadInputSchema.optional(),
    workloadB: workloadInputSchema.optional(),
  })
  .refine(
    (data) =>
      (Boolean(data.scenarioAId) && Boolean(data.scenarioBId)) ||
      (Boolean(data.workloadA) && Boolean(data.workloadB)),
    {
      message: "Provide either both scenarioAId & scenarioBId or both workloadA & workloadB",
    }
  );

export const saveScenarioSchema = z.object({
  workload: workloadInputSchema,
  breakEvenMonths: z.number().int().min(1).max(120).optional(),
  isPublic: z.boolean().default(true),
  ownerPin: z.string().trim().min(4).max(32).optional(),
});

export const aiParseRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Please describe your workload in at least 10 characters")
    .max(2000, "Description must be 2000 characters or fewer"),
});

export const aiParsedWorkloadSchema = z.object({
  workload: workloadInputSchema.partial(),
  estimatedFields: z.array(z.string()),
  explanation: z.string(),
});

export function ensureWorkloadDefaults(input: Partial<WorkloadInput>): WorkloadInput {
  return {
    scenarioName: input.scenarioName ?? "Untitled Scenario",
    applicationName: input.applicationName ?? "New Application",
    applicationType: input.applicationType ?? "Custom Workload",
    users: input.users ?? 500,
    storageGb: input.storageGb ?? 100,
    dataTransferGb: input.dataTransferGb ?? 200,
    requiresOsControl: input.requiresOsControl ?? false,
    dataMustStayOnCampus: input.dataMustStayOnCampus ?? false,
    suitableForSaas: input.suitableForSaas ?? false,
    sharedAcrossInstitutions: input.sharedAcrossInstitutions ?? false,
    cloudProcessingPermitted: input.cloudProcessingPermitted ?? false,
    hourlyTraffic:
      Array.isArray(input.hourlyTraffic) && input.hourlyTraffic.length === 24
        ? input.hourlyTraffic.map((n) => (Number.isFinite(n) && n >= 0 ? n : 0))
        : Array(24).fill(50),
  };
}
