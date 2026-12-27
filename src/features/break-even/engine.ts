import { CLOUD_CONFIG } from "@/config/cloud.config";
import { calculateHourlyRequiredInstances } from "@/features/cost-estimation/engine";
import { safeRound } from "@/lib/utils";
import type {
  BreakEvenAnalysisResult,
  BreakEvenMonthPoint,
  HostingOptionKey,
} from "@/types/cloud.types";

/**
 * Compares cumulative Cloud costs vs cumulative On-Premise costs over N months.
 *
 * Formulas (NO double-counting of hardware amortization!):
 *   Cloud cumulative(m) = monthlyCloudCost * m
 *   On-Prem cumulative(m) = upfrontHardwareCost + (monthlyMaintenance * m)
 */
export function calculateBreakEven(params: {
  cloudMonthlyCostInr: number;
  cloudOptionKey: HostingOptionKey;
  cloudOptionName: string;
  hourlyTraffic: number[];
  months?: number;
}): BreakEvenAnalysisResult {
  const months = Math.min(
    CLOUD_CONFIG.parameters.maxBreakEvenMonths,
    Math.max(1, Math.round(params.months ?? CLOUD_CONFIG.parameters.defaultBreakEvenMonths))
  );

  const serverInstances = calculateHourlyRequiredInstances(
    params.hourlyTraffic,
    CLOUD_CONFIG.pricing.onPremise.capacityRps
  );
  const onPremiseServerCount = Math.max(
    CLOUD_CONFIG.parameters.minInstances,
    ...serverInstances
  );
  const onPremiseUpfrontCostInr = safeRound(
    onPremiseServerCount * CLOUD_CONFIG.pricing.onPremise.serverUpfrontCostInr,
    2
  );
  const onPremiseMonthlyMaintenanceInr = safeRound(
    onPremiseServerCount *
      CLOUD_CONFIG.pricing.onPremise.monthlyMaintenancePerServerInr,
    2
  );

  const cloudMonthlyCostInr = Math.max(0, safeRound(params.cloudMonthlyCostInr, 2));

  // Mathematical break-even check (strictly lower monthly recurring cost required)
  const monthlyDiff = cloudMonthlyCostInr - onPremiseMonthlyMaintenanceInr;
  let theoreticalBreakEvenMonth: number | null = null;
  if (monthlyDiff > 0) {
    // First integer month m where upfront + maint*m < cloud*m
    theoreticalBreakEvenMonth =
      Math.floor(onPremiseUpfrontCostInr / monthlyDiff) + 1;
  }

  const timeline: BreakEvenMonthPoint[] = [];
  let breakEvenMonthInWindow: number | null = null;

  for (let m = 0; m <= months; m++) {
    const cloudCumulativeInr = safeRound(cloudMonthlyCostInr * m, 2);
    const onPremiseCumulativeInr = safeRound(
      onPremiseUpfrontCostInr + onPremiseMonthlyMaintenanceInr * m,
      2
    );
    const differenceInr = safeRound(
      cloudCumulativeInr - onPremiseCumulativeInr,
      2
    );

    if (breakEvenMonthInWindow === null && m > 0 && differenceInr > 0) {
      breakEvenMonthInWindow = m;
    }

    timeline.push({
      month: m,
      cloudCumulativeInr,
      onPremiseCumulativeInr,
      differenceInr,
    });
  }

  const endPoint = timeline[timeline.length - 1];
  const cloudTotalAtEndInr = endPoint.cloudCumulativeInr;
  const onPremiseTotalAtEndInr = endPoint.onPremiseCumulativeInr;
  const savingsAtEndInr = safeRound(onPremiseTotalAtEndInr - cloudTotalAtEndInr, 2);
  const baseForPct = Math.max(cloudTotalAtEndInr, onPremiseTotalAtEndInr);
  const savingsAtEndPct =
    baseForPct > 0 ? safeRound((Math.abs(savingsAtEndInr) / baseForPct) * 100, 1) : 0;

  let cheaperAtEnd: BreakEvenAnalysisResult["cheaperAtEnd"] = "tie";
  if (cloudTotalAtEndInr < onPremiseTotalAtEndInr) cheaperAtEnd = "cloud";
  else if (onPremiseTotalAtEndInr < cloudTotalAtEndInr) cheaperAtEnd = "on-premise";

  const neverBreaksEven = monthlyDiff <= 0;
  let reason: string;
  if (neverBreaksEven) {
    reason = `No break-even occurs under the current assumptions because the monthly cloud cost (₹${cloudMonthlyCostInr.toLocaleString("en-IN")}) is less than or equal to on-premise monthly maintenance (₹${onPremiseMonthlyMaintenanceInr.toLocaleString("en-IN")}).`;
  } else if (breakEvenMonthInWindow !== null) {
    reason = `On-premise becomes cheaper than ${params.cloudOptionName} in month ${breakEvenMonthInWindow} (recovery of ₹${onPremiseUpfrontCostInr.toLocaleString("en-IN")} hardware investment).`;
  } else {
    reason = `Break-even does not occur within ${months} months; mathematically, on-premise would become cheaper in month ${theoreticalBreakEvenMonth}.`;
  }

  return {
    months,
    cloudOptionKey: params.cloudOptionKey,
    cloudOptionName: params.cloudOptionName,
    cloudMonthlyCostInr,
    onPremiseServerCount,
    onPremiseUpfrontCostInr,
    onPremiseMonthlyMaintenanceInr,
    breakEvenMonth: neverBreaksEven ? null : theoreticalBreakEvenMonth,
    neverBreaksEven,
    reason,
    cloudTotalAtEndInr,
    onPremiseTotalAtEndInr,
    savingsAtEndInr,
    savingsAtEndPct,
    cheaperAtEnd,
    timeline,
  };
}
