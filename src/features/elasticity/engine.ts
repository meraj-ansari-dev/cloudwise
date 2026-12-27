import { CLOUD_CONFIG } from "@/config/cloud.config";
import {
  calculateRequiredInstances,
  calculateStorageCost,
  calculateTransferCost,
} from "@/features/cost-estimation/engine";
import { formatHourLabel, safeRound } from "@/lib/utils";
import type {
  ElasticitySimulationResult,
  HourlySimulationPoint,
  SimulationTarget,
} from "@/types/cloud.types";

function getTargetConfig(target: SimulationTarget) {
  if (target === "paas") {
    return {
      label: "PaaS Instance",
      hourlyPriceInr: CLOUD_CONFIG.pricing.paas.hourlyPriceInr,
      capacityRps: CLOUD_CONFIG.pricing.paas.capacityRps,
      maxScaleUpPerHour: CLOUD_CONFIG.parameters.paasMaxScaleUpPerHour,
    };
  }
  const spec = CLOUD_CONFIG.pricing.iaas[target];
  return {
    label: `${spec.label} (IaaS)`,
    hourlyPriceInr: spec.hourlyPriceInr,
    capacityRps: spec.capacityRps,
    maxScaleUpPerHour: null,
  };
}

/**
 * Simulates 24-hour elastic scaling under ABES Cloud's operational constraints:
 * - Hour 0 starts with the exact required instance count.
 * - A scale-up request made during hour h becomes available at hour h + 1.
 * - Never scales below minimum instances (1).
 * - PaaS scales up by at most +1 instance per hour (single-instance increments).
 * - Immediate scale-down is permitted when demand decreases.
 * - SLA breach = availableInstances < requiredInstances (exceeds 70% target utilization).
 * - Physical breach = trafficRps > availableInstances * ratedCapacity.
 */
export function simulateElasticity(
  hourlyTraffic: number[],
  target: SimulationTarget,
  storageGb = 0,
  dataTransferGb = 0
): ElasticitySimulationResult {
  const cfg = getTargetConfig(target);
  const { targetUtilization, minInstances, scaleUpDelayHours, daysPerMonth } =
    CLOUD_CONFIG.parameters;
  const effectiveCapPerInst = safeRound(cfg.capacityRps * targetUtilization, 2);

  const requiredSeries = hourlyTraffic.map((rps) =>
    calculateRequiredInstances(rps, cfg.capacityRps, targetUtilization)
  );
  const peakInstances = Math.max(minInstances, ...requiredSeries);
  const totalFixedInstanceHours = peakInstances * CLOUD_CONFIG.parameters.hoursPerDay;
  const totalRequiredInstanceHours = requiredSeries.reduce((a, b) => a + b, 0);

  const points: HourlySimulationPoint[] = [];
  let available = requiredSeries[0] ?? minInstances;
  let pendingScaleUp = 0;
  let scaleUpEvents = 0;
  let scaleDownEvents = 0;
  const slaBreachHours: number[] = [];
  const physicalBreachHours: number[] = [];
  let totalActualInstanceHours = 0;

  for (let hour = 0; hour < hourlyTraffic.length; hour++) {
    const trafficRps = Math.max(0, hourlyTraffic[hour] ?? 0);
    const requiredInstances = requiredSeries[hour] ?? minInstances;
    const prevAvailable = available;
    const arrivingScaleUp = hour === 0 ? 0 : pendingScaleUp;

    let scalingAction: HourlySimulationPoint["scalingAction"] = "hold";
    if (hour === 0) {
      available = requiredInstances;
      scalingAction = "init";
    } else {
      // Bring previously queued scale-up online
      const afterScaleUp = prevAvailable + arrivingScaleUp;

      // Allow immediate scale-down if demand is now lower than available
      if (requiredInstances < afterScaleUp) {
        available = Math.max(minInstances, requiredInstances);
      } else {
        available = Math.max(minInstances, afterScaleUp);
      }

      const delta = available - prevAvailable;
      if (delta > 0) {
        scalingAction = "scale-up";
        scaleUpEvents++;
      } else if (delta < 0) {
        scalingAction = "scale-down";
        scaleDownEvents++;
      } else {
        scalingAction = "hold";
      }
    }

    const scalingDelta = hour === 0 ? 0 : available - prevAvailable;

    // Queue next hour's scale-up if currently under-provisioned
    const deficit = Math.max(0, requiredInstances - available);
    if (deficit > 0) {
      pendingScaleUp =
        cfg.maxScaleUpPerHour !== null
          ? Math.min(cfg.maxScaleUpPerHour, deficit)
          : deficit;
    } else {
      pendingScaleUp = 0;
    }

    const isSlaBreach = available < requiredInstances;
    const physicalCapacityRps = available * cfg.capacityRps;
    const effectiveCapacityRps = safeRound(available * effectiveCapPerInst, 2);
    const isPhysicalCapacityBreach = trafficRps > physicalCapacityRps + 1e-9;

    if (isSlaBreach) slaBreachHours.push(hour);
    if (isPhysicalCapacityBreach) physicalBreachHours.push(hour);

    totalActualInstanceHours += available;

    points.push({
      hour,
      hourLabel: formatHourLabel(hour),
      trafficRps,
      requiredInstances,
      availableInstances: available,
      fixedInstances: peakInstances,
      pendingScaleUpFromPrevHour: arrivingScaleUp,
      effectiveCapacityRps,
      physicalCapacityRps,
      scalingAction,
      scalingDelta,
      isSlaBreach,
      isPhysicalCapacityBreach,
      deficitInstances: deficit,
      hourlyCostActualInr: safeRound(available * cfg.hourlyPriceInr, 2),
      hourlyCostRequiredInr: safeRound(requiredInstances * cfg.hourlyPriceInr, 2),
      hourlyCostFixedInr: safeRound(peakInstances * cfg.hourlyPriceInr, 2),
    });
  }

  const overProvisioningWastePct =
    totalFixedInstanceHours > 0
      ? safeRound(
          ((totalFixedInstanceHours - totalRequiredInstanceHours) /
            totalFixedInstanceHours) *
            100,
          1
        )
      : 0;

  const fixedMonthlyCostInr = safeRound(
    totalFixedInstanceHours * cfg.hourlyPriceInr * daysPerMonth,
    2
  );
  const idealElasticMonthlyCostInr = safeRound(
    totalRequiredInstanceHours * cfg.hourlyPriceInr * daysPerMonth,
    2
  );
  const actualSimulatedMonthlyCostInr = safeRound(
    totalActualInstanceHours * cfg.hourlyPriceInr * daysPerMonth,
    2
  );
  const idealMonthlyScalingSavingsInr = safeRound(
    (totalFixedInstanceHours - totalRequiredInstanceHours) *
      cfg.hourlyPriceInr *
      daysPerMonth,
    2
  );
  const actualMonthlyDiffFromFixedInr = safeRound(
    fixedMonthlyCostInr - actualSimulatedMonthlyCostInr,
    2
  );

  return {
    target,
    targetLabel: cfg.label,
    hourlyPriceInr: cfg.hourlyPriceInr,
    instanceCapacityRps: cfg.capacityRps,
    effectiveCapacityPerInstanceRps: effectiveCapPerInst,
    maxScaleUpPerHour: cfg.maxScaleUpPerHour,
    scaleUpDelayHours,
    points,
    peakInstances,
    averageRequiredInstances: safeRound(
      totalRequiredInstanceHours / CLOUD_CONFIG.parameters.hoursPerDay,
      2
    ),
    averageAvailableInstances: safeRound(
      totalActualInstanceHours / CLOUD_CONFIG.parameters.hoursPerDay,
      2
    ),
    totalRequiredInstanceHours,
    totalActualInstanceHours,
    totalFixedInstanceHours,
    scaleUpEvents,
    scaleDownEvents,
    slaBreachHours,
    physicalBreachHours,
    overProvisioningWastePct,
    fixedMonthlyCostInr,
    idealElasticMonthlyCostInr,
    actualSimulatedMonthlyCostInr,
    idealMonthlyScalingSavingsInr,
    actualMonthlyDiffFromFixedInr,
    storageCostInr: calculateStorageCost(storageGb),
    transferCostInr: calculateTransferCost(dataTransferGb),
    assumptions: [
      "Hour 0 initializes available instances to the exact required instance count.",
      `Scale-up requests take ${scaleUpDelayHours} hour to become active (1-hour cold start / boot delay).`,
      `Minimum instance count is ${minInstances} even during zero-traffic hours.`,
      cfg.maxScaleUpPerHour !== null
        ? `PaaS scales up in single-instance increments, adding at most ${cfg.maxScaleUpPerHour} instance per hour.`
        : "IaaS launches all requested additional instances together after the 1-hour delay.",
      "Scale-down occurs immediately when required demand drops below available instances.",
      `An SLA breach is flagged whenever available instances cannot maintain the ${targetUtilization * 100}% target utilization headroom.`,
      "Actual billed instance-hours are shown separately from baseline required instance-hours so delayed scaling is never misrepresented as cost optimization.",
    ],
  };
}

export function simulateAllTargets(
  hourlyTraffic: number[],
  storageGb = 0,
  dataTransferGb = 0
): Record<SimulationTarget, ElasticitySimulationResult> {
  return {
    small: simulateElasticity(hourlyTraffic, "small", storageGb, dataTransferGb),
    medium: simulateElasticity(hourlyTraffic, "medium", storageGb, dataTransferGb),
    large: simulateElasticity(hourlyTraffic, "large", storageGb, dataTransferGb),
    paas: simulateElasticity(hourlyTraffic, "paas", storageGb, dataTransferGb),
  };
}
