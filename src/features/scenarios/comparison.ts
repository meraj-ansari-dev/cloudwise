import { safeRound } from "@/lib/utils";
import type { FullEstimateResult } from "@/types/cloud.types";

export interface ComparisonMetricRow {
  key: string;
  label: string;
  unit: "number" | "inr" | "percent" | "hours" | "gb" | "rps" | "text";
  valueA: number | string;
  valueB: number | string;
  diffAbs: number | null;
  diffPct: number | null;
}

export interface ScenarioComparisonResult {
  scenarioA: FullEstimateResult;
  scenarioB: FullEstimateResult;
  metrics: ComparisonMetricRow[];
  costOptionsComparison: Array<{
    optionKey: string;
    name: string;
    costA: number;
    costB: number;
    diffAbs: number;
    diffPct: number;
  }>;
}

function makeNumericRow(
  key: string,
  label: string,
  unit: ComparisonMetricRow["unit"],
  valueA: number,
  valueB: number
): ComparisonMetricRow {
  const diffAbs = safeRound(valueB - valueA, 2);
  const diffPct =
    valueA !== 0 ? safeRound(((valueB - valueA) / Math.abs(valueA)) * 100, 1) : null;
  return { key, label, unit, valueA, valueB, diffAbs, diffPct };
}

export function buildScenarioComparison(
  scenarioA: FullEstimateResult,
  scenarioB: FullEstimateResult
): ScenarioComparisonResult {
  const metrics: ComparisonMetricRow[] = [
    makeNumericRow(
      "users",
      "Number of Users",
      "number",
      scenarioA.workload.users,
      scenarioB.workload.users
    ),
    makeNumericRow(
      "avgTraffic",
      "Average Traffic (req/s)",
      "rps",
      scenarioA.costEstimation.trafficSummary.averageRps,
      scenarioB.costEstimation.trafficSummary.averageRps
    ),
    makeNumericRow(
      "peakTraffic",
      "Peak Traffic (req/s)",
      "rps",
      scenarioA.costEstimation.trafficSummary.peakRps,
      scenarioB.costEstimation.trafficSummary.peakRps
    ),
    makeNumericRow(
      "storageGb",
      "Storage (GB)",
      "gb",
      scenarioA.workload.storageGb,
      scenarioB.workload.storageGb
    ),
    makeNumericRow(
      "dataTransferGb",
      "Data Transfer Out (GB/mo)",
      "gb",
      scenarioA.workload.dataTransferGb,
      scenarioB.workload.dataTransferGb
    ),
    {
      key: "serviceModel",
      label: "Recommended Service Model",
      unit: "text",
      valueA: scenarioA.recommendation.serviceModel,
      valueB: scenarioB.recommendation.serviceModel,
      diffAbs: null,
      diffPct: null,
    },
    {
      key: "deploymentModel",
      label: "Recommended Deployment Model",
      unit: "text",
      valueA: scenarioA.recommendation.deploymentModel,
      valueB: scenarioB.recommendation.deploymentModel,
      diffAbs: null,
      diffPct: null,
    },
    {
      key: "vmSize",
      label: "Selected VM Size",
      unit: "text",
      valueA: scenarioA.recommendation.recommendedVmSize
        ? scenarioA.recommendation.recommendedVmSize.toUpperCase()
        : "N/A",
      valueB: scenarioB.recommendation.recommendedVmSize
        ? scenarioB.recommendation.recommendedVmSize.toUpperCase()
        : "N/A",
      diffAbs: null,
      diffPct: null,
    },
    makeNumericRow(
      "recommendedCost",
      "Recommended Monthly Cost",
      "inr",
      scenarioA.recommendation.estimatedMonthlyCostInr,
      scenarioB.recommendation.estimatedMonthlyCostInr
    ),
    makeNumericRow(
      "peakInstances",
      "Peak Instances (Elasticity Target)",
      "number",
      scenarioA.elasticity.peakInstances,
      scenarioB.elasticity.peakInstances
    ),
    makeNumericRow(
      "slaBreaches",
      "SLA Breach Hours (24h)",
      "hours",
      scenarioA.elasticity.slaBreachHours.length,
      scenarioB.elasticity.slaBreachHours.length
    ),
    makeNumericRow(
      "wastePct",
      "Over-Provisioning Waste (%)",
      "percent",
      scenarioA.elasticity.overProvisioningWastePct,
      scenarioB.elasticity.overProvisioningWastePct
    ),
    makeNumericRow(
      "scalingSavings",
      "Ideal Monthly Scaling Savings",
      "inr",
      scenarioA.elasticity.idealMonthlyScalingSavingsInr,
      scenarioB.elasticity.idealMonthlyScalingSavingsInr
    ),
  ];

  const costOptionsComparison = scenarioA.costEstimation.options.map((optA) => {
    const optB = scenarioB.costEstimation.options.find((o) => o.key === optA.key);
    const costB = optB?.totalMonthlyCostInr ?? 0;
    const diffAbs = safeRound(costB - optA.totalMonthlyCostInr, 2);
    const diffPct =
      optA.totalMonthlyCostInr !== 0
        ? safeRound((diffAbs / optA.totalMonthlyCostInr) * 100, 1)
        : 0;
    return {
      optionKey: optA.key,
      name: optA.name,
      costA: optA.totalMonthlyCostInr,
      costB,
      diffAbs,
      diffPct,
    };
  });

  return { scenarioA, scenarioB, metrics, costOptionsComparison };
}
