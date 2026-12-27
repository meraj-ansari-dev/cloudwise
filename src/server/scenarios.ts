import type { Scenario } from "@prisma/client";
import type { FullEstimateResult, ScenarioRecord } from "@/types/cloud.types";

/**
 * Strips internal security fields (such as ownerTokenHash) before returning
 * a scenario record to any client or public share URL.
 */
export function mapScenarioRow(row: Scenario): ScenarioRecord {
  const hourlyTraffic = Array.isArray(row.hourlyTraffic)
    ? row.hourlyTraffic.map((n) => Number(n) || 0)
    : Array(24).fill(0);

  return {
    id: row.id,
    scenarioName: row.scenarioName,
    applicationName: row.applicationName,
    applicationType: row.applicationType,
    users: row.users,
    storageGb: row.storageGb,
    dataTransferGb: row.dataTransferGb,
    requiresOsControl: row.requiresOsControl,
    dataMustStayOnCampus: row.dataMustStayOnCampus,
    suitableForSaas: row.suitableForSaas,
    sharedAcrossInstitutions: row.sharedAcrossInstitutions,
    cloudProcessingPermitted: row.cloudProcessingPermitted,
    hourlyTraffic,
    configVersion: row.configVersion,
    results: row.results as unknown as FullEstimateResult,
    isPublic: row.isPublic,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
