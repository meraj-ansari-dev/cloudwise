import type { VmSizeKey } from "@/config/cloud.config";

export type ServiceModel = "IaaS" | "PaaS" | "SaaS";

export type DeploymentModel =
  | "Public Cloud"
  | "Private Cloud"
  | "Hybrid Cloud"
  | "Community Cloud";

export type HostingOptionKey =
  | "iaas-on-demand"
  | "iaas-reserved"
  | "paas"
  | "saas"
  | "on-premise";

export type ApplicationType =
  | "College ERP"
  | "Food Delivery Application"
  | "E-commerce Platform"
  | "Learning Management System"
  | "Healthcare Portal"
  | "Streaming Platform"
  | "Startup Website"
  | "Constant Traffic"
  | "Custom Workload";

export interface WorkloadInput {
  scenarioName: string;
  applicationName: string;
  applicationType: ApplicationType;
  users: number;
  storageGb: number;
  dataTransferGb: number;
  requiresOsControl: boolean;
  dataMustStayOnCampus: boolean;
  suitableForSaas: boolean;
  sharedAcrossInstitutions: boolean;
  cloudProcessingPermitted: boolean;
  hourlyTraffic: number[]; // Exactly 24 non-negative numbers (RPS)
}

export interface TrafficSummary {
  averageRps: number;
  peakRps: number;
  peakHour: number;
  minRps: number;
  minHour: number;
  totalDailyRequestsEstimate: number;
}

export interface VmCostEstimate {
  vmSize: VmSizeKey;
  label: string;
  vCpu: number;
  ramGb: number;
  capacityRps: number;
  effectiveCapacityRps: number;
  hourlyPriceInr: number;
  reservedHourlyPriceInr: number;
  hourlyRequiredInstances: number[];
  totalDailyInstanceHours: number;
  peakInstances: number;
  averageInstances: number;
  onDemandMonthlyComputeInr: number;
  reservedMonthlyComputeInr: number;
  onDemandTotalMonthlyInr: number;
  reservedTotalMonthlyInr: number;
}

export interface HostingOptionCost {
  key: HostingOptionKey;
  name: string;
  serviceModel: ServiceModel | "On-Premise";
  deploymentType: "Cloud" | "On-Premise";
  selectedVmSize?: VmSizeKey;
  instanceLabel: string;
  computeCostInr: number;
  storageCostInr: number;
  transferCostInr: number;
  totalMonthlyCostInr: number;
  totalAnnualCostInr: number;
  differenceFromCheapestInr: number;
  differenceFromCheapestPct: number;
  isCheapest: boolean;
  isCompatible: boolean;
  incompatibilityReasons: string[];
  notes: string;
  /** Optional one-time hardware investment (on-premise only). */
  oneTimeInvestmentInr?: number;
  /** Optional recurring maintenance (on-premise only). */
  monthlyMaintenanceInr?: number;
  /** Required server count (on-premise only). */
  requiredServers?: number;
  /** Monthly amortized hardware portion (on-premise only). */
  monthlyAmortizedHardwareInr?: number;
}

export interface CostEstimationResult {
  trafficSummary: TrafficSummary;
  storageCostInr: number;
  transferCostInr: number;
  vmBreakdown: Record<VmSizeKey, VmCostEstimate>;
  cheapestVmSizeOnDemand: VmSizeKey;
  cheapestVmSizeReserved: VmSizeKey;
  paasHourlyRequiredInstances: number[];
  paasTotalDailyInstanceHours: number;
  paasPeakInstances: number;
  onPremiseRequiredServers: number;
  onPremiseOneTimeCostInr: number;
  onPremiseMonthlyMaintenanceInr: number;
  onPremiseMonthlyAmortizedHardwareInr: number;
  options: HostingOptionCost[];
  cheapestOptionKey: HostingOptionKey;
  cheapestCompatibleOptionKey: HostingOptionKey | null;
}

export interface TriggeredRule {
  id: string;
  category: "service" | "deployment" | "sizing";
  priority: number;
  title: string;
  condition: string;
  outcome: string;
  matchedInputs: string[];
}

export interface ModelAlternative {
  model: string;
  category: "service" | "deployment";
  compatible: boolean;
  reason: string;
  pros: string[];
  cons: string[];
}

export interface RecommendationResult {
  serviceModel: ServiceModel;
  deploymentModel: DeploymentModel;
  recommendedVmSize: VmSizeKey | null;
  recommendedHostingKey: HostingOptionKey;
  estimatedMonthlyCostInr: number;
  reasons: string[];
  triggeredRules: TriggeredRule[];
  alternatives: ModelAlternative[];
  advantages: string[];
  disadvantages: string[];
}

export interface HourlySimulationPoint {
  hour: number;
  hourLabel: string;
  trafficRps: number;
  requiredInstances: number;
  availableInstances: number;
  fixedInstances: number;
  pendingScaleUpFromPrevHour: number;
  effectiveCapacityRps: number;
  physicalCapacityRps: number;
  scalingAction: "scale-up" | "scale-down" | "hold" | "init";
  scalingDelta: number;
  isSlaBreach: boolean;
  isPhysicalCapacityBreach: boolean;
  deficitInstances: number;
  hourlyCostActualInr: number;
  hourlyCostRequiredInr: number;
  hourlyCostFixedInr: number;
}

export type SimulationTarget = VmSizeKey | "paas";

export interface ElasticitySimulationResult {
  target: SimulationTarget;
  targetLabel: string;
  hourlyPriceInr: number;
  instanceCapacityRps: number;
  effectiveCapacityPerInstanceRps: number;
  maxScaleUpPerHour: number | null;
  scaleUpDelayHours: number;
  points: HourlySimulationPoint[];
  peakInstances: number;
  averageRequiredInstances: number;
  averageAvailableInstances: number;
  totalRequiredInstanceHours: number;
  totalActualInstanceHours: number;
  totalFixedInstanceHours: number;
  scaleUpEvents: number;
  scaleDownEvents: number;
  slaBreachHours: number[];
  physicalBreachHours: number[];
  overProvisioningWastePct: number;
  fixedMonthlyCostInr: number;
  idealElasticMonthlyCostInr: number;
  actualSimulatedMonthlyCostInr: number;
  idealMonthlyScalingSavingsInr: number;
  actualMonthlyDiffFromFixedInr: number;
  storageCostInr: number;
  transferCostInr: number;
  assumptions: string[];
}

export interface HybridCandidatePoint {
  reservedInstances: number;
  peakOnDemandInstances: number;
  totalOnDemandInstanceHoursDaily: number;
  monthlyReservedComputeInr: number;
  monthlyOnDemandComputeInr: number;
  totalMonthlyComputeInr: number;
  totalMonthlyCostWithStorageTransferInr: number;
  hourlySchedule: Array<{
    hour: number;
    required: number;
    reserved: number;
    onDemand: number;
  }>;
}

export interface HybridOptimizationResult {
  optimalVmSize: VmSizeKey;
  optimalVmLabel: string;
  optimalReservedInstances: number;
  peakOnDemandInstances: number;
  optimalMixedMonthlyComputeInr: number;
  optimalMixedTotalMonthlyInr: number;
  pureOnDemandMonthlyComputeInr: number;
  pureReservedMonthlyComputeInr: number;
  savingsVsOnDemandInr: number;
  savingsVsOnDemandPct: number;
  savingsVsReservedInr: number;
  savingsVsReservedPct: number;
  optimalSchedule: HybridCandidatePoint["hourlySchedule"];
  byVmSize: Record<
    VmSizeKey,
    {
      vmSize: VmSizeKey;
      label: string;
      peakInstances: number;
      best: HybridCandidatePoint;
      candidates: HybridCandidatePoint[];
    }
  >;
}

export interface BreakEvenMonthPoint {
  month: number;
  cloudCumulativeInr: number;
  onPremiseCumulativeInr: number;
  differenceInr: number; // cloud - onPremise (positive means on-premise is cheaper)
}

export interface BreakEvenAnalysisResult {
  months: number;
  cloudOptionKey: HostingOptionKey;
  cloudOptionName: string;
  cloudMonthlyCostInr: number;
  onPremiseServerCount: number;
  onPremiseUpfrontCostInr: number;
  onPremiseMonthlyMaintenanceInr: number;
  breakEvenMonth: number | null; // First month where onPremiseCumulative < cloudCumulative
  neverBreaksEven: boolean;
  reason: string;
  cloudTotalAtEndInr: number;
  onPremiseTotalAtEndInr: number;
  savingsAtEndInr: number; // Positive means cloud saves money vs on-prem
  savingsAtEndPct: number;
  cheaperAtEnd: "cloud" | "on-premise" | "tie";
  timeline: BreakEvenMonthPoint[];
}

export interface FullEstimateResult {
  configVersion: string;
  calculatedAt: string;
  workload: WorkloadInput;
  costEstimation: CostEstimationResult;
  recommendation: RecommendationResult;
  elasticity: ElasticitySimulationResult;
  elasticityByTarget: Record<SimulationTarget, ElasticitySimulationResult>;
  hybridOptimization: HybridOptimizationResult;
  breakEven: BreakEvenAnalysisResult;
}

export interface ScenarioRecord {
  id: string;
  scenarioName: string;
  applicationName: string;
  applicationType: string;
  users: number;
  storageGb: number;
  dataTransferGb: number;
  requiresOsControl: boolean;
  dataMustStayOnCampus: boolean;
  suitableForSaas: boolean;
  sharedAcrossInstitutions: boolean;
  cloudProcessingPermitted: boolean;
  hourlyTraffic: number[];
  configVersion: string;
  results: FullEstimateResult;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}
