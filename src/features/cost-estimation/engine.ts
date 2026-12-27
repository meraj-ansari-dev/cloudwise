import {
  CLOUD_CONFIG,
  EFFECTIVE_CAPACITY_RPS,
  VM_SIZE_ORDER,
  getReservedHourlyPrice,
  type VmSizeKey,
} from "@/config/cloud.config";
import { safeRound } from "@/lib/utils";
import type {
  CostEstimationResult,
  HostingOptionCost,
  HostingOptionKey,
  TrafficSummary,
  VmCostEstimate,
  WorkloadInput,
} from "@/types/cloud.types";

/**
 * Computes required instances for a given RPS, instance capacity, and target utilization.
 * Formula: max(minInstances, ceil(rps / (capacity * targetUtilization)))
 */
export function calculateRequiredInstances(
  requestsPerSecond: number,
  instanceCapacityRps: number,
  targetUtilization: number = CLOUD_CONFIG.parameters.targetUtilization
): number {
  const safeRps = Math.max(0, requestsPerSecond);
  const effectiveCapacity = instanceCapacityRps * targetUtilization;
  if (effectiveCapacity <= 0) {
    return CLOUD_CONFIG.parameters.minInstances;
  }
  const rawCount =
    safeRps === 0 ? 0 : Math.ceil(safeRps / effectiveCapacity - 1e-10);
  return Math.max(CLOUD_CONFIG.parameters.minInstances, rawCount);
}

export function calculateHourlyRequiredInstances(
  hourlyTraffic: number[],
  instanceCapacityRps: number,
  targetUtilization: number = CLOUD_CONFIG.parameters.targetUtilization
): number[] {
  return hourlyTraffic.map((rps) =>
    calculateRequiredInstances(rps, instanceCapacityRps, targetUtilization)
  );
}

export function summarizeTraffic(hourlyTraffic: number[]): TrafficSummary {
  let sum = 0;
  let peakRps = -Infinity;
  let peakHour = 0;
  let minRps = Infinity;
  let minHour = 0;

  for (let hour = 0; hour < hourlyTraffic.length; hour++) {
    const rps = hourlyTraffic[hour] ?? 0;
    sum += rps;
    if (rps > peakRps) {
      peakRps = rps;
      peakHour = hour;
    }
    if (rps < minRps) {
      minRps = rps;
      minHour = hour;
    }
  }

  const count = hourlyTraffic.length || 1;
  return {
    averageRps: safeRound(sum / count, 2),
    peakRps: peakRps === -Infinity ? 0 : safeRound(peakRps, 2),
    peakHour,
    minRps: minRps === Infinity ? 0 : safeRound(minRps, 2),
    minHour,
    totalDailyRequestsEstimate: Math.round(sum * 3600),
  };
}

export function calculateStorageCost(storageGb: number): number {
  return safeRound(
    Math.max(0, storageGb) * CLOUD_CONFIG.pricing.storagePerGbMonthInr,
    2
  );
}

export function calculateTransferCost(dataTransferGb: number): number {
  return safeRound(
    Math.max(0, dataTransferGb) * CLOUD_CONFIG.pricing.dataTransferOutPerGbInr,
    2
  );
}

export function calculateVmEstimate(
  vmSize: VmSizeKey,
  hourlyTraffic: number[],
  storageCostInr: number,
  transferCostInr: number
): VmCostEstimate {
  const spec = CLOUD_CONFIG.pricing.iaas[vmSize];
  const reservedHourlyPriceInr = getReservedHourlyPrice(vmSize);
  const hourlyRequiredInstances = calculateHourlyRequiredInstances(
    hourlyTraffic,
    spec.capacityRps
  );
  const totalDailyInstanceHours = hourlyRequiredInstances.reduce(
    (acc, n) => acc + n,
    0
  );
  const peakInstances = Math.max(
    CLOUD_CONFIG.parameters.minInstances,
    ...hourlyRequiredInstances
  );
  const averageInstances = safeRound(
    totalDailyInstanceHours / CLOUD_CONFIG.parameters.hoursPerDay,
    2
  );

  const onDemandMonthlyComputeInr = safeRound(
    totalDailyInstanceHours *
      spec.hourlyPriceInr *
      CLOUD_CONFIG.parameters.daysPerMonth,
    2
  );
  const reservedMonthlyComputeInr = safeRound(
    peakInstances *
      reservedHourlyPriceInr *
      CLOUD_CONFIG.parameters.hoursPerMonth,
    2
  );

  const odStorage = CLOUD_CONFIG.costPolicies.applyStorageTo.iaasOnDemand
    ? storageCostInr
    : 0;
  const odTransfer = CLOUD_CONFIG.costPolicies.applyTransferTo.iaasOnDemand
    ? transferCostInr
    : 0;
  const resStorage = CLOUD_CONFIG.costPolicies.applyStorageTo.iaasReserved
    ? storageCostInr
    : 0;
  const resTransfer = CLOUD_CONFIG.costPolicies.applyTransferTo.iaasReserved
    ? transferCostInr
    : 0;

  return {
    vmSize,
    label: spec.label,
    vCpu: spec.vCpu,
    ramGb: spec.ramGb,
    capacityRps: spec.capacityRps,
    effectiveCapacityRps: EFFECTIVE_CAPACITY_RPS[vmSize],
    hourlyPriceInr: spec.hourlyPriceInr,
    reservedHourlyPriceInr: safeRound(reservedHourlyPriceInr, 2),
    hourlyRequiredInstances,
    totalDailyInstanceHours,
    peakInstances,
    averageInstances,
    onDemandMonthlyComputeInr,
    reservedMonthlyComputeInr,
    onDemandTotalMonthlyInr: safeRound(
      onDemandMonthlyComputeInr + odStorage + odTransfer,
      2
    ),
    reservedTotalMonthlyInr: safeRound(
      reservedMonthlyComputeInr + resStorage + resTransfer,
      2
    ),
  };
}

function getCompatibilityReasons(
  optionKey: HostingOptionKey,
  workload: WorkloadInput
): string[] {
  const reasons: string[] = [];
  const strictlyPrivateOnly =
    workload.dataMustStayOnCampus && !workload.cloudProcessingPermitted;

  switch (optionKey) {
    case "iaas-on-demand":
    case "iaas-reserved":
      if (strictlyPrivateOnly) {
        reasons.push(
          "Data must remain strictly on campus with cloud processing disallowed (Private Cloud / On-Premise required)."
        );
      }
      break;
    case "paas":
      if (workload.requiresOsControl) {
        reasons.push(
          "Application requires OS-level control, which PaaS abstracts away."
        );
      }
      if (strictlyPrivateOnly) {
        reasons.push(
          "Data must remain strictly on campus with cloud processing disallowed."
        );
      }
      break;
    case "saas":
      if (workload.requiresOsControl) {
        reasons.push(
          "SaaS does not provide OS-level or infrastructure control."
        );
      }
      if (workload.dataMustStayOnCampus) {
        reasons.push(
          "SaaS hosts data on vendor cloud infrastructure, conflicting with on-campus data residency."
        );
      }
      if (!workload.suitableForSaas) {
        reasons.push(
          "Workload was not marked as suitable for ready-made SaaS software."
        );
      }
      break;
    case "on-premise":
      // Technically compatible with all stated compliance/control needs
      break;
  }

  return reasons;
}

export function estimateCosts(workload: WorkloadInput): CostEstimationResult {
  const trafficSummary = summarizeTraffic(workload.hourlyTraffic);
  const storageCostInr = calculateStorageCost(workload.storageGb);
  const transferCostInr = calculateTransferCost(workload.dataTransferGb);

  // 1. IaaS VM breakdown (Small, Medium, Large)
  const vmBreakdown = {
    small: calculateVmEstimate(
      "small",
      workload.hourlyTraffic,
      storageCostInr,
      transferCostInr
    ),
    medium: calculateVmEstimate(
      "medium",
      workload.hourlyTraffic,
      storageCostInr,
      transferCostInr
    ),
    large: calculateVmEstimate(
      "large",
      workload.hourlyTraffic,
      storageCostInr,
      transferCostInr
    ),
  };

  // Pick cheapest VM size for On-Demand and Reserved (tie-break: smaller VM for granular scaling)
  let cheapestVmSizeOnDemand: VmSizeKey = "small";
  let cheapestVmSizeReserved: VmSizeKey = "small";
  for (const key of VM_SIZE_ORDER) {
    if (
      vmBreakdown[key].onDemandMonthlyComputeInr <
      vmBreakdown[cheapestVmSizeOnDemand].onDemandMonthlyComputeInr
    ) {
      cheapestVmSizeOnDemand = key;
    }
    if (
      vmBreakdown[key].reservedMonthlyComputeInr <
      vmBreakdown[cheapestVmSizeReserved].reservedMonthlyComputeInr
    ) {
      cheapestVmSizeReserved = key;
    }
  }

  const bestOdVm = vmBreakdown[cheapestVmSizeOnDemand];
  const bestResVm = vmBreakdown[cheapestVmSizeReserved];

  // 2. PaaS
  const paasHourlyRequiredInstances = calculateHourlyRequiredInstances(
    workload.hourlyTraffic,
    CLOUD_CONFIG.pricing.paas.capacityRps
  );
  const paasTotalDailyInstanceHours = paasHourlyRequiredInstances.reduce(
    (acc, n) => acc + n,
    0
  );
  const paasPeakInstances = Math.max(
    CLOUD_CONFIG.parameters.minInstances,
    ...paasHourlyRequiredInstances
  );
  const paasComputeInr = safeRound(
    paasTotalDailyInstanceHours *
      CLOUD_CONFIG.pricing.paas.hourlyPriceInr *
      CLOUD_CONFIG.parameters.daysPerMonth,
    2
  );
  const paasStorage = CLOUD_CONFIG.costPolicies.applyStorageTo.paas
    ? storageCostInr
    : 0;
  const paasTransfer = CLOUD_CONFIG.costPolicies.applyTransferTo.paas
    ? transferCostInr
    : 0;

  // 3. SaaS
  const saasComputeInr = safeRound(
    workload.users * CLOUD_CONFIG.pricing.saas.monthlyPricePerUserInr,
    2
  );
  const saasStorage = CLOUD_CONFIG.costPolicies.applyStorageTo.saas
    ? storageCostInr
    : 0;
  const saasTransfer = CLOUD_CONFIG.costPolicies.applyTransferTo.saas
    ? transferCostInr
    : 0;

  // 4. On-Premise
  const onPremiseHourlyInstances = calculateHourlyRequiredInstances(
    workload.hourlyTraffic,
    CLOUD_CONFIG.pricing.onPremise.capacityRps
  );
  const onPremiseRequiredServers = Math.max(
    CLOUD_CONFIG.parameters.minInstances,
    ...onPremiseHourlyInstances
  );
  const onPremiseOneTimeCostInr = safeRound(
    onPremiseRequiredServers *
      CLOUD_CONFIG.pricing.onPremise.serverUpfrontCostInr,
    2
  );
  const onPremiseMonthlyMaintenanceInr = safeRound(
    onPremiseRequiredServers *
      CLOUD_CONFIG.pricing.onPremise.monthlyMaintenancePerServerInr,
    2
  );
  const onPremiseMonthlyAmortizedHardwareInr = safeRound(
    onPremiseOneTimeCostInr / CLOUD_CONFIG.pricing.onPremise.amortizationMonths,
    2
  );
  const onPremiseMonthlyComputeInr = safeRound(
    onPremiseRequiredServers *
      (CLOUD_CONFIG.pricing.onPremise.serverUpfrontCostInr /
        CLOUD_CONFIG.pricing.onPremise.amortizationMonths +
        CLOUD_CONFIG.pricing.onPremise.monthlyMaintenancePerServerInr),
    2
  );
  const onPremStorage = CLOUD_CONFIG.costPolicies.applyStorageTo.onPremise
    ? storageCostInr
    : 0;
  const onPremTransfer = CLOUD_CONFIG.costPolicies.applyTransferTo.onPremise
    ? transferCostInr
    : 0;

  // Assemble raw 5 options
  const rawOptions: Array<
    Omit<
      HostingOptionCost,
      "differenceFromCheapestInr" | "differenceFromCheapestPct" | "isCheapest"
    >
  > = [
    {
      key: "iaas-on-demand",
      name: "On-Demand IaaS",
      serviceModel: "IaaS",
      deploymentType: "Cloud",
      selectedVmSize: cheapestVmSizeOnDemand,
      instanceLabel: `${bestOdVm.label} (${bestOdVm.totalDailyInstanceHours} inst-hrs/day)`,
      computeCostInr: bestOdVm.onDemandMonthlyComputeInr,
      storageCostInr: CLOUD_CONFIG.costPolicies.applyStorageTo.iaasOnDemand
        ? storageCostInr
        : 0,
      transferCostInr: CLOUD_CONFIG.costPolicies.applyTransferTo.iaasOnDemand
        ? transferCostInr
        : 0,
      totalMonthlyCostInr: bestOdVm.onDemandTotalMonthlyInr,
      totalAnnualCostInr: safeRound(
        bestOdVm.onDemandTotalMonthlyInr *
          CLOUD_CONFIG.parameters.monthsPerYear,
        2
      ),
      isCompatible: getCompatibilityReasons("iaas-on-demand", workload).length === 0,
      incompatibilityReasons: getCompatibilityReasons("iaas-on-demand", workload),
      notes: `Baseline required instance-hours on ${bestOdVm.label} (${bestOdVm.vCpu} vCPU, ${bestOdVm.ramGb} GB RAM). Includes ABES Cloud storage & outbound transfer.`,
    },
    {
      key: "iaas-reserved",
      name: "Reserved IaaS",
      serviceModel: "IaaS",
      deploymentType: "Cloud",
      selectedVmSize: cheapestVmSizeReserved,
      instanceLabel: `${bestResVm.peakInstances} × ${bestResVm.label} (720 hrs/mo)`,
      computeCostInr: bestResVm.reservedMonthlyComputeInr,
      storageCostInr: CLOUD_CONFIG.costPolicies.applyStorageTo.iaasReserved
        ? storageCostInr
        : 0,
      transferCostInr: CLOUD_CONFIG.costPolicies.applyTransferTo.iaasReserved
        ? transferCostInr
        : 0,
      totalMonthlyCostInr: bestResVm.reservedTotalMonthlyInr,
      totalAnnualCostInr: safeRound(
        bestResVm.reservedTotalMonthlyInr *
          CLOUD_CONFIG.parameters.monthsPerYear,
        2
      ),
      isCompatible: getCompatibilityReasons("iaas-reserved", workload).length === 0,
      incompatibilityReasons: getCompatibilityReasons("iaas-reserved", workload),
      notes: `40% discount billed for 720 hrs/month sized for peak (${bestResVm.peakInstances} instances). Zero scale-up SLA breaches at peak.`,
    },
    {
      key: "paas",
      name: "PaaS",
      serviceModel: "PaaS",
      deploymentType: "Cloud",
      instanceLabel: `${paasTotalDailyInstanceHours} inst-hrs/day (peak ${paasPeakInstances})`,
      computeCostInr: paasComputeInr,
      storageCostInr: paasStorage,
      transferCostInr: paasTransfer,
      totalMonthlyCostInr: safeRound(
        paasComputeInr + paasStorage + paasTransfer,
        2
      ),
      totalAnnualCostInr: safeRound(
        (paasComputeInr + paasStorage + paasTransfer) *
          CLOUD_CONFIG.parameters.monthsPerYear,
        2
      ),
      isCompatible: getCompatibilityReasons("paas", workload).length === 0,
      incompatibilityReasons: getCompatibilityReasons("paas", workload),
      notes: `Managed runtime at ₹${CLOUD_CONFIG.pricing.paas.hourlyPriceInr}/hr (${CLOUD_CONFIG.pricing.paas.capacityRps} req/s). Includes ABES Cloud storage & outbound transfer.`,
    },
    {
      key: "saas",
      name: "SaaS",
      serviceModel: "SaaS",
      deploymentType: "Cloud",
      instanceLabel: `${workload.users.toLocaleString("en-IN")} users (unlimited cap.)`,
      computeCostInr: saasComputeInr,
      storageCostInr: saasStorage,
      transferCostInr: saasTransfer,
      totalMonthlyCostInr: safeRound(
        saasComputeInr + saasStorage + saasTransfer,
        2
      ),
      totalAnnualCostInr: safeRound(
        (saasComputeInr + saasStorage + saasTransfer) *
          CLOUD_CONFIG.parameters.monthsPerYear,
        2
      ),
      isCompatible: getCompatibilityReasons("saas", workload).length === 0,
      incompatibilityReasons: getCompatibilityReasons("saas", workload),
      notes: `Flat ₹${CLOUD_CONFIG.pricing.saas.monthlyPricePerUserInr}/user/month subscription. Storage and outbound transfer treated as included.`,
    },
    {
      key: "on-premise",
      name: "On-Premise",
      serviceModel: "On-Premise",
      deploymentType: "On-Premise",
      instanceLabel: `${onPremiseRequiredServers} server${onPremiseRequiredServers === 1 ? "" : "s"} (${CLOUD_CONFIG.pricing.onPremise.capacityRps} req/s each)`,
      computeCostInr: onPremiseMonthlyComputeInr,
      storageCostInr: onPremStorage,
      transferCostInr: onPremTransfer,
      totalMonthlyCostInr: safeRound(
        onPremiseMonthlyComputeInr + onPremStorage + onPremTransfer,
        2
      ),
      totalAnnualCostInr: safeRound(
        (onPremiseMonthlyComputeInr + onPremStorage + onPremTransfer) *
          CLOUD_CONFIG.parameters.monthsPerYear,
        2
      ),
      isCompatible: getCompatibilityReasons("on-premise", workload).length === 0,
      incompatibilityReasons: getCompatibilityReasons("on-premise", workload),
      notes: `Amortized over ${CLOUD_CONFIG.pricing.onPremise.amortizationMonths} mo: ₹${onPremiseOneTimeCostInr.toLocaleString("en-IN")} upfront + ₹${onPremiseMonthlyMaintenanceInr.toLocaleString("en-IN")}/mo maintenance. No extra storage/transfer charge specified.`,
      oneTimeInvestmentInr: onPremiseOneTimeCostInr,
      monthlyMaintenanceInr: onPremiseMonthlyMaintenanceInr,
      requiredServers: onPremiseRequiredServers,
      monthlyAmortizedHardwareInr: onPremiseMonthlyAmortizedHardwareInr,
    },
  ];

  // Determine cheapest overall and cheapest compatible
  let cheapestOption = rawOptions[0];
  let cheapestCompatibleOption: (typeof rawOptions)[number] | null = null;

  for (const opt of rawOptions) {
    if (opt.totalMonthlyCostInr < cheapestOption.totalMonthlyCostInr) {
      cheapestOption = opt;
    }
    if (opt.isCompatible) {
      if (
        !cheapestCompatibleOption ||
        opt.totalMonthlyCostInr < cheapestCompatibleOption.totalMonthlyCostInr
      ) {
        cheapestCompatibleOption = opt;
      }
    }
  }

  const cheapestCost = cheapestOption.totalMonthlyCostInr;
  const options: HostingOptionCost[] = rawOptions.map((opt) => {
    const diff = safeRound(opt.totalMonthlyCostInr - cheapestCost, 2);
    const diffPct =
      cheapestCost > 0 ? safeRound((diff / cheapestCost) * 100, 1) : 0;
    return {
      ...opt,
      differenceFromCheapestInr: diff,
      differenceFromCheapestPct: diffPct,
      isCheapest: opt.key === cheapestOption.key,
    };
  });

  return {
    trafficSummary,
    storageCostInr,
    transferCostInr,
    vmBreakdown,
    cheapestVmSizeOnDemand,
    cheapestVmSizeReserved,
    paasHourlyRequiredInstances,
    paasTotalDailyInstanceHours,
    paasPeakInstances,
    onPremiseRequiredServers,
    onPremiseOneTimeCostInr,
    onPremiseMonthlyMaintenanceInr,
    onPremiseMonthlyAmortizedHardwareInr,
    options,
    cheapestOptionKey: cheapestOption.key,
    cheapestCompatibleOptionKey: cheapestCompatibleOption
      ? cheapestCompatibleOption.key
      : null,
  };
}
