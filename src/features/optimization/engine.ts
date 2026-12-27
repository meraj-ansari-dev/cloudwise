import {
  CLOUD_CONFIG,
  VM_SIZE_ORDER,
  getReservedHourlyPrice,
  type VmSizeKey,
} from "@/config/cloud.config";
import {
  calculateHourlyRequiredInstances,
  calculateStorageCost,
  calculateTransferCost,
} from "@/features/cost-estimation/engine";
import { safeRound } from "@/lib/utils";
import type {
  HybridCandidatePoint,
  HybridOptimizationResult,
} from "@/types/cloud.types";

/**
 * Evaluates every combination of Reserved (0..peak) + On-Demand instances
 * across all three IaaS VM sizes (Small, Medium, Large) to find the exact
 * lowest-cost hybrid provisioning plan.
 *
 * Formulas:
 *   Reserved cost = reserved * hourlyPrice * 0.60 * 720
 *   On-demand cost = sum(max(0, req[h] - reserved)) * hourlyPrice * 30
 */
export function optimizeHybridPricing(
  hourlyTraffic: number[],
  storageGb = 0,
  dataTransferGb = 0
): HybridOptimizationResult {
  const storageCostInr = calculateStorageCost(storageGb);
  const transferCostInr = calculateTransferCost(dataTransferGb);
  const { daysPerMonth, hoursPerMonth, minInstances } = CLOUD_CONFIG.parameters;

  const byVmSize = {} as HybridOptimizationResult["byVmSize"];

  let globalBestVm: VmSizeKey = "small";
  let globalBestCandidate: HybridCandidatePoint | null = null;

  for (const vmSize of VM_SIZE_ORDER) {
    const spec = CLOUD_CONFIG.pricing.iaas[vmSize];
    const reservedHourlyPrice = getReservedHourlyPrice(vmSize);
    const hourlyRequired = calculateHourlyRequiredInstances(
      hourlyTraffic,
      spec.capacityRps
    );
    const peakInstances = Math.max(minInstances, ...hourlyRequired);

    const candidates: HybridCandidatePoint[] = [];
    let bestForVm: HybridCandidatePoint | null = null;

    for (let reserved = 0; reserved <= peakInstances; reserved++) {
      let onDemandDailyHours = 0;
      let peakOnDemand = 0;
      const hourlySchedule: HybridCandidatePoint["hourlySchedule"] = [];

      for (let hour = 0; hour < hourlyRequired.length; hour++) {
        const req = hourlyRequired[hour] ?? minInstances;
        const onDemand = Math.max(0, req - reserved);
        onDemandDailyHours += onDemand;
        if (onDemand > peakOnDemand) peakOnDemand = onDemand;
        hourlySchedule.push({
          hour,
          required: req,
          reserved,
          onDemand,
        });
      }

      const monthlyReservedComputeInr = safeRound(
        reserved * reservedHourlyPrice * hoursPerMonth,
        2
      );
      const monthlyOnDemandComputeInr = safeRound(
        onDemandDailyHours * spec.hourlyPriceInr * daysPerMonth,
        2
      );
      const totalMonthlyComputeInr = safeRound(
        monthlyReservedComputeInr + monthlyOnDemandComputeInr,
        2
      );

      const candidate: HybridCandidatePoint = {
        reservedInstances: reserved,
        peakOnDemandInstances: peakOnDemand,
        totalOnDemandInstanceHoursDaily: onDemandDailyHours,
        monthlyReservedComputeInr,
        monthlyOnDemandComputeInr,
        totalMonthlyComputeInr,
        totalMonthlyCostWithStorageTransferInr: safeRound(
          totalMonthlyComputeInr + storageCostInr + transferCostInr,
          2
        ),
        hourlySchedule,
      };

      candidates.push(candidate);

      if (
        !bestForVm ||
        candidate.totalMonthlyComputeInr < bestForVm.totalMonthlyComputeInr
      ) {
        bestForVm = candidate;
      }
    }

    const guaranteedBest = bestForVm!;
    byVmSize[vmSize] = {
      vmSize,
      label: spec.label,
      peakInstances,
      best: guaranteedBest,
      candidates,
    };

    if (
      !globalBestCandidate ||
      guaranteedBest.totalMonthlyComputeInr <
        globalBestCandidate.totalMonthlyComputeInr
    ) {
      globalBestCandidate = guaranteedBest;
      globalBestVm = vmSize;
    }
  }

  const optimal = byVmSize[globalBestVm];
  const pureOnDemandMonthlyComputeInr =
    optimal.candidates[0]?.totalMonthlyComputeInr ?? 0;
  const pureReservedMonthlyComputeInr =
    optimal.candidates[optimal.candidates.length - 1]?.totalMonthlyComputeInr ??
    0;

  const savingsVsOnDemandInr = safeRound(
    pureOnDemandMonthlyComputeInr - optimal.best.totalMonthlyComputeInr,
    2
  );
  const savingsVsReservedInr = safeRound(
    pureReservedMonthlyComputeInr - optimal.best.totalMonthlyComputeInr,
    2
  );

  return {
    optimalVmSize: globalBestVm,
    optimalVmLabel: optimal.label,
    optimalReservedInstances: optimal.best.reservedInstances,
    peakOnDemandInstances: optimal.best.peakOnDemandInstances,
    optimalMixedMonthlyComputeInr: optimal.best.totalMonthlyComputeInr,
    optimalMixedTotalMonthlyInr:
      optimal.best.totalMonthlyCostWithStorageTransferInr,
    pureOnDemandMonthlyComputeInr,
    pureReservedMonthlyComputeInr,
    savingsVsOnDemandInr,
    savingsVsOnDemandPct:
      pureOnDemandMonthlyComputeInr > 0
        ? safeRound((savingsVsOnDemandInr / pureOnDemandMonthlyComputeInr) * 100, 1)
        : 0,
    savingsVsReservedInr,
    savingsVsReservedPct:
      pureReservedMonthlyComputeInr > 0
        ? safeRound((savingsVsReservedInr / pureReservedMonthlyComputeInr) * 100, 1)
        : 0,
    optimalSchedule: optimal.best.hourlySchedule,
    byVmSize,
  };
}
