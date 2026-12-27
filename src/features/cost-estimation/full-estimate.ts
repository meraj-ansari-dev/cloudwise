import { CALCULATION_CONFIG_VERSION, CLOUD_CONFIG } from "@/config/cloud.config";
import { calculateBreakEven } from "@/features/break-even/engine";
import { estimateCosts } from "@/features/cost-estimation/engine";
import { simulateAllTargets } from "@/features/elasticity/engine";
import { optimizeHybridPricing } from "@/features/optimization/engine";
import { recommendArchitecture } from "@/features/recommendation/engine";
import type {
  FullEstimateResult,
  SimulationTarget,
  WorkloadInput,
} from "@/types/cloud.types";

export interface FullEstimateOptions {
  breakEvenMonths?: number;
  simulationTarget?: SimulationTarget;
}

/**
 * Pure orchestrator running the complete CloudWise pipeline:
 * 1. Cost estimation across all 5 hosting options & 3 IaaS VM sizes
 * 2. Deterministic rule-based recommendation engine
 * 3. 24-hour elasticity simulation for all targets (Small/Medium/Large/PaaS)
 * 4. Hybrid Reserved + On-Demand pricing optimization
 * 5. Cloud vs On-Premise break-even analysis (no double-counted amortization)
 */
export function runFullEstimate(
  workload: WorkloadInput,
  options: FullEstimateOptions = {}
): FullEstimateResult {
  const costEstimation = estimateCosts(workload);
  const recommendation = recommendArchitecture(workload, costEstimation);
  const elasticityByTarget = simulateAllTargets(
    workload.hourlyTraffic,
    workload.storageGb,
    workload.dataTransferGb
  );

  // Pick the most relevant elasticity target for default display
  let defaultTarget: SimulationTarget = options.simulationTarget ?? "paas";
  if (!options.simulationTarget) {
    if (recommendation.recommendedVmSize) {
      defaultTarget = recommendation.recommendedVmSize;
    } else if (recommendation.serviceModel === "PaaS") {
      defaultTarget = "paas";
    } else {
      defaultTarget = costEstimation.cheapestVmSizeOnDemand;
    }
  }

  const elasticity = elasticityByTarget[defaultTarget];
  const hybridOptimization = optimizeHybridPricing(
    workload.hourlyTraffic,
    workload.storageGb,
    workload.dataTransferGb
  );

  // Compare the recommended cloud option (or cheapest on-demand cloud option if recommendation is on-premise)
  const cloudComparisonOption =
    recommendation.recommendedHostingKey !== "on-premise"
      ? costEstimation.options.find(
          (o) => o.key === recommendation.recommendedHostingKey
        )
      : costEstimation.options.find((o) => o.key === "iaas-on-demand") ??
        costEstimation.options[0];

  const breakEven = calculateBreakEven({
    cloudMonthlyCostInr: cloudComparisonOption?.totalMonthlyCostInr ?? 0,
    cloudOptionKey: cloudComparisonOption?.key ?? "iaas-on-demand",
    cloudOptionName: cloudComparisonOption?.name ?? "On-Demand IaaS",
    hourlyTraffic: workload.hourlyTraffic,
    months: options.breakEvenMonths ?? CLOUD_CONFIG.parameters.defaultBreakEvenMonths,
  });

  return {
    configVersion: CALCULATION_CONFIG_VERSION,
    calculatedAt: new Date().toISOString(),
    workload,
    costEstimation,
    recommendation,
    elasticity,
    elasticityByTarget,
    hybridOptimization,
    breakEven,
  };
}
