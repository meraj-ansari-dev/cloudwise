/**
 * Centralized ABES Cloud Rate Card & System Configuration.
 *
 * IMPORTANT: All prices, instance capacities, simulation rules, and
 * billing assumptions MUST be imported from this file. Never hardcode
 * pricing or system constants anywhere else in the codebase.
 */

export const CALCULATION_CONFIG_VERSION = "2026.1.0";

export type VmSizeKey = "small" | "medium" | "large";

export interface VmSpec {
  readonly key: VmSizeKey;
  readonly label: string;
  readonly shortLabel: string;
  readonly vCpu: number;
  readonly ramGb: number;
  readonly hourlyPriceInr: number;
  readonly capacityRps: number;
}

export const VM_SPECS: Record<VmSizeKey, VmSpec> = {
  small: {
    key: "small",
    label: "Small VM",
    shortLabel: "Small",
    vCpu: 2,
    ramGb: 4,
    hourlyPriceInr: 4,
    capacityRps: 100,
  },
  medium: {
    key: "medium",
    label: "Medium VM",
    shortLabel: "Medium",
    vCpu: 4,
    ramGb: 8,
    hourlyPriceInr: 8,
    capacityRps: 200,
  },
  large: {
    key: "large",
    label: "Large VM",
    shortLabel: "Large",
    vCpu: 8,
    ramGb: 16,
    hourlyPriceInr: 16,
    capacityRps: 400,
  },
} as const;

export const VM_SIZE_ORDER: readonly VmSizeKey[] = ["small", "medium", "large"];

export const CLOUD_CONFIG = {
  providerName: "ABES Cloud",
  configVersion: CALCULATION_CONFIG_VERSION,
  currency: {
    code: "INR",
    symbol: "₹",
    locale: "en-IN",
  },
  pricing: {
    iaas: VM_SPECS,
    reservedDiscountRate: 0.4, // 40% discount off on-demand hourly price
    reservedPriceMultiplier: 0.6, // Pay 60% of on-demand hourly rate
    paas: {
      label: "PaaS Instance",
      hourlyPriceInr: 6,
      capacityRps: 150,
    },
    saas: {
      label: "SaaS Subscription",
      monthlyPricePerUserInr: 150,
      capacityRps: Number.POSITIVE_INFINITY,
    },
    onPremise: {
      label: "On-Premise Server",
      serverUpfrontCostInr: 240000,
      monthlyMaintenancePerServerInr: 3000,
      capacityRps: 400,
      amortizationMonths: 36,
    },
    storagePerGbMonthInr: 2,
    dataTransferOutPerGbInr: 5,
  },
  parameters: {
    targetUtilization: 0.7, // 70% target utilization headroom
    minInstances: 1,
    scaleUpDelayHours: 1,
    paasMaxScaleUpPerHour: 1, // PaaS adds at most 1 instance per hour
    hoursPerDay: 24,
    daysPerMonth: 30,
    hoursPerMonth: 720, // 24 * 30
    monthsPerYear: 12,
    defaultBreakEvenMonths: 36,
    maxBreakEvenMonths: 120,
    maxPayloadBytes: 64 * 1024, // 64 KB API payload limit
  },
  /**
   * Configurable policy flags for storage and data-transfer billing.
   * The problem statement does not prescribe separate storage/transfer
   * charges for SaaS or on-premise hosting.
   */
  costPolicies: {
    applyStorageTo: {
      iaasOnDemand: true,
      iaasReserved: true,
      paas: true,
      saas: false,
      onPremise: false,
    },
    applyTransferTo: {
      iaasOnDemand: true,
      iaasReserved: true,
      paas: true,
      saas: false,
      onPremise: false,
    },
  },
  assumptions: [
    "All pricing uses the fictional ABES Cloud Rate Card (no AWS/Azure/GCP rates).",
    "Required instances per hour = max(1, ceil(RPS / (instanceCapacity × 0.70))).",
    "Baseline monthly costs use required instance-hours multiplied by 30 days (720 hours/month).",
    "Reserved IaaS provides a 40% hourly discount billed across all 720 hours/month sized for peak demand.",
    "ABES Cloud storage (₹2/GB/month) and outbound transfer (₹5/GB) apply to IaaS and PaaS options.",
    "SaaS treats storage and outbound transfer as included in the ₹150/user/month subscription.",
    "On-premise hosting treats local storage and transfer as having no additional specified charges.",
    "On-premise monthly cost amortizes ₹2,40,000/server over 36 months plus ₹3,000/server/month maintenance.",
    "Break-even analysis uses upfront hardware cost + recurring maintenance (never double-counts amortization).",
    "Elasticity simulation initializes hour 0 at required instances, enforces a 1-hour scale-up delay, allows immediate scale-down, and never drops below 1 instance.",
    "For PaaS elasticity, scaling adds at most 1 instance per hour in single-instance increments.",
  ],
} as const;

export const EFFECTIVE_CAPACITY_RPS = {
  small: VM_SPECS.small.capacityRps * CLOUD_CONFIG.parameters.targetUtilization,
  medium: VM_SPECS.medium.capacityRps * CLOUD_CONFIG.parameters.targetUtilization,
  large: VM_SPECS.large.capacityRps * CLOUD_CONFIG.parameters.targetUtilization,
  paas: CLOUD_CONFIG.pricing.paas.capacityRps * CLOUD_CONFIG.parameters.targetUtilization,
  onPremise:
    CLOUD_CONFIG.pricing.onPremise.capacityRps * CLOUD_CONFIG.parameters.targetUtilization,
} as const;

export function getReservedHourlyPrice(vmSize: VmSizeKey): number {
  return (
    CLOUD_CONFIG.pricing.iaas[vmSize].hourlyPriceInr *
    CLOUD_CONFIG.pricing.reservedPriceMultiplier
  );
}
