import { CLOUD_CONFIG } from "@/config/cloud.config";
import type {
  CostEstimationResult,
  DeploymentModel,
  HostingOptionKey,
  ModelAlternative,
  RecommendationResult,
  ServiceModel,
  TriggeredRule,
  WorkloadInput,
} from "@/types/cloud.types";

export interface DecisionRuleSpec {
  id: string;
  category: "service" | "deployment" | "sizing";
  priority: number;
  title: string;
  condition: string;
  outcome: string;
  rationale: string;
}

/**
 * Full deterministic rule catalog used both by the engine and displayed
 * transparently on the "How We Decide" page.
 */
export const DECISION_RULES: readonly DecisionRuleSpec[] = [
  {
    id: "SVC-1",
    category: "service",
    priority: 1,
    title: "OS-Level Control Required",
    condition: "requiresOsControl === true",
    outcome: "IaaS",
    rationale:
      "Neither PaaS nor SaaS exposes kernel settings, custom OS packages, or low-level networking controls. IaaS is mandatory.",
  },
  {
    id: "SVC-2",
    category: "service",
    priority: 2,
    title: "Strict On-Campus Residency (No Cloud Processing)",
    condition:
      "dataMustStayOnCampus === true AND cloudProcessingPermitted === false",
    outcome: "IaaS",
    rationale:
      "Public SaaS and managed multi-tenant PaaS cannot operate exclusively inside campus boundaries; private infrastructure (IaaS/on-premise servers) is required.",
  },
  {
    id: "SVC-3",
    category: "service",
    priority: 3,
    title: "Ready-Made SaaS Fit",
    condition:
      "suitableForSaas === true AND requiresOsControl === false AND dataMustStayOnCampus === false",
    outcome: "SaaS",
    rationale:
      "When turnkey software covers the workflow without custom OS or residency restrictions, SaaS removes infrastructure operations completely.",
  },
  {
    id: "SVC-4",
    category: "service",
    priority: 4,
    title: "Default Managed Platform",
    condition: "Otherwise",
    outcome: "PaaS",
    rationale:
      "PaaS minimizes DevOps overhead (managed OS, runtime, auto-scaling) while still allowing custom application code.",
  },
  {
    id: "DEP-1",
    category: "deployment",
    priority: 1,
    title: "On-Campus Data, No Cloud Processing",
    condition:
      "dataMustStayOnCampus === true AND cloudProcessingPermitted === false",
    outcome: "Private Cloud",
    rationale:
      "Both storage and compute must stay physically on campus to satisfy strict regulatory or institutional privacy mandates.",
  },
  {
    id: "DEP-2",
    category: "deployment",
    priority: 2,
    title: "On-Campus Data with Permitted Cloud Processing",
    condition:
      "dataMustStayOnCampus === true AND cloudProcessingPermitted === true",
    outcome: "Hybrid Cloud",
    rationale:
      "Sensitive records remain on campus while elastic compute bursts safely onto ABES Cloud during peak hours.",
  },
  {
    id: "DEP-3",
    category: "deployment",
    priority: 3,
    title: "Shared Multi-Institution Infrastructure",
    condition:
      "sharedAcrossInstitutions === true AND dataMustStayOnCampus === false",
    outcome: "Community Cloud",
    rationale:
      "Peer institutions (e.g., colleges or clinics) with shared governance can pool costs and compliance controls safely.",
  },
  {
    id: "DEP-4",
    category: "deployment",
    priority: 4,
    title: "Standard Elastic Hosting",
    condition: "Otherwise",
    outcome: "Public Cloud",
    rationale:
      "Public Cloud offers immediate elasticity, zero hardware CapEx, and pay-as-you-go billing when no residency restrictions block it.",
  },
  {
    id: "SIZE-1",
    category: "sizing",
    priority: 1,
    title: "Cheapest Compliant Hosting & VM Size",
    condition: "For IaaS or Private Cloud",
    outcome: "Lowest-cost VM size (Small / Medium / Large)",
    rationale:
      "Evaluates Small (2 vCPU), Medium (4 vCPU), and Large (8 vCPU) VMs at 70% target utilization across 24 hours, picking the lowest monthly compute cost and comparing On-Demand vs Reserved (40% off).",
  },
] as const;

export function recommendArchitecture(
  workload: WorkloadInput,
  costs: CostEstimationResult
): RecommendationResult {
  const triggeredRules: TriggeredRule[] = [];
  const reasons: string[] = [];

  // --- 1. SERVICE MODEL DECISION (deterministic priority order) ---
  let serviceModel: ServiceModel;
  const strictlyPrivateOnly =
    workload.dataMustStayOnCampus && !workload.cloudProcessingPermitted;

  if (workload.requiresOsControl) {
    serviceModel = "IaaS";
    triggeredRules.push({
      id: "SVC-1",
      category: "service",
      priority: 1,
      title: "OS-Level Control Required",
      condition: "requiresOsControl === true",
      outcome: "IaaS",
      matchedInputs: ["requiresOsControl = Yes"],
    });
    reasons.push(
      "You require OS-level control, so IaaS is selected to grant full virtual machine and kernel access."
    );
  } else if (strictlyPrivateOnly) {
    serviceModel = "IaaS";
    triggeredRules.push({
      id: "SVC-2",
      category: "service",
      priority: 2,
      title: "Strict On-Campus Residency (No Cloud Processing)",
      condition:
        "dataMustStayOnCampus === true AND cloudProcessingPermitted === false",
      outcome: "IaaS",
      matchedInputs: [
        "dataMustStayOnCampus = Yes",
        "cloudProcessingPermitted = No",
      ],
    });
    reasons.push(
      "Data must remain strictly on campus without cloud processing, ruling out public SaaS and multi-tenant PaaS."
    );
  } else if (workload.suitableForSaas && !workload.dataMustStayOnCampus) {
    serviceModel = "SaaS";
    triggeredRules.push({
      id: "SVC-3",
      category: "service",
      priority: 3,
      title: "Ready-Made SaaS Fit",
      condition:
        "suitableForSaas === true AND requiresOsControl === false AND dataMustStayOnCampus === false",
      outcome: "SaaS",
      matchedInputs: [
        "suitableForSaas = Yes",
        "requiresOsControl = No",
        "dataMustStayOnCampus = No",
      ],
    });
    reasons.push(
      "A ready-made SaaS product meets your needs with no OS-level control or on-campus data restrictions, removing infrastructure management."
    );
  } else {
    serviceModel = "PaaS";
    const matched = ["requiresOsControl = No"];
    if (!workload.suitableForSaas) matched.push("suitableForSaas = No");
    if (workload.dataMustStayOnCampus) {
      matched.push("dataMustStayOnCampus = Yes (blocks pure SaaS)");
    }
    triggeredRules.push({
      id: "SVC-4",
      category: "service",
      priority: 4,
      title: "Default Managed Platform",
      condition: "Otherwise",
      outcome: "PaaS",
      matchedInputs: matched,
    });
    reasons.push(
      workload.dataMustStayOnCampus && workload.suitableForSaas
        ? "Although suitable for SaaS, on-campus data restrictions prevent vendor-hosted SaaS. PaaS handles the compute layer while sensitive data stays on campus."
        : "PaaS provides the lowest operational overhead for custom applications that do not need OS-level access."
    );
  }

  // --- 2. DEPLOYMENT MODEL DECISION (deterministic priority order) ---
  let deploymentModel: DeploymentModel;

  if (strictlyPrivateOnly) {
    deploymentModel = "Private Cloud";
    triggeredRules.push({
      id: "DEP-1",
      category: "deployment",
      priority: 1,
      title: "On-Campus Data, No Cloud Processing",
      condition:
        "dataMustStayOnCampus === true AND cloudProcessingPermitted === false",
      outcome: "Private Cloud",
      matchedInputs: [
        "dataMustStayOnCampus = Yes",
        "cloudProcessingPermitted = No",
      ],
    });
    reasons.push(
      "Private Cloud keeps all sensitive data and application processing physically on campus."
    );
  } else if (workload.dataMustStayOnCampus && workload.cloudProcessingPermitted) {
    deploymentModel = "Hybrid Cloud";
    triggeredRules.push({
      id: "DEP-2",
      category: "deployment",
      priority: 2,
      title: "On-Campus Data with Permitted Cloud Processing",
      condition:
        "dataMustStayOnCampus === true AND cloudProcessingPermitted === true",
      outcome: "Hybrid Cloud",
      matchedInputs: [
        "dataMustStayOnCampus = Yes",
        "cloudProcessingPermitted = Yes",
      ],
    });
    reasons.push(
      "Hybrid Cloud stores sensitive data securely on campus while allowing ABES Cloud to handle elastic application traffic."
    );
  } else if (workload.sharedAcrossInstitutions && !workload.dataMustStayOnCampus) {
    deploymentModel = "Community Cloud";
    triggeredRules.push({
      id: "DEP-3",
      category: "deployment",
      priority: 3,
      title: "Shared Multi-Institution Infrastructure",
      condition:
        "sharedAcrossInstitutions === true AND dataMustStayOnCampus === false",
      outcome: "Community Cloud",
      matchedInputs: [
        "sharedAcrossInstitutions = Yes",
        "dataMustStayOnCampus = No",
      ],
    });
    reasons.push(
      "Community Cloud lets multiple institutions with shared goals pool infrastructure and compliance requirements cost-effectively."
    );
  } else {
    deploymentModel = "Public Cloud";
    triggeredRules.push({
      id: "DEP-4",
      category: "deployment",
      priority: 4,
      title: "Standard Elastic Hosting",
      condition: "Otherwise",
      outcome: "Public Cloud",
      matchedInputs: [
        "dataMustStayOnCampus = No",
        "sharedAcrossInstitutions = No",
      ],
    });
    reasons.push(
      "Public Cloud is compatible with your workload and delivers full elasticity with zero upfront hardware investment."
    );
  }

  // --- 3. HOSTING OPTION & VM SIZING ---
  let recommendedVmSize = null as RecommendationResult["recommendedVmSize"];
  let recommendedHostingKey: HostingOptionKey;
  let estimatedMonthlyCostInr: number;

  if (strictlyPrivateOnly) {
    recommendedHostingKey = "on-premise";
    const onPrem = costs.options.find((o) => o.key === "on-premise")!;
    estimatedMonthlyCostInr = onPrem.totalMonthlyCostInr;
    triggeredRules.push({
      id: "SIZE-1",
      category: "sizing",
      priority: 1,
      title: "On-Premise Server Sizing",
      condition: "Private Cloud required",
      outcome: `${costs.onPremiseRequiredServers} server${costs.onPremiseRequiredServers === 1 ? "" : "s"} (400 req/s each)`,
      matchedInputs: [
        `Peak RPS = ${costs.trafficSummary.peakRps}`,
        `Target utilization = ${CLOUD_CONFIG.parameters.targetUtilization * 100}%`,
      ],
    });
    reasons.push(
      `Sizing ${costs.onPremiseRequiredServers} dedicated on-premise server(s) at 70% utilization satisfies peak demand of ${costs.trafficSummary.peakRps} req/s.`
    );
  } else if (serviceModel === "IaaS") {
    const odOption = costs.options.find((o) => o.key === "iaas-on-demand")!;
    const resOption = costs.options.find((o) => o.key === "iaas-reserved")!;
    if (resOption.totalMonthlyCostInr <= odOption.totalMonthlyCostInr) {
      recommendedHostingKey = "iaas-reserved";
      recommendedVmSize = costs.cheapestVmSizeReserved;
      estimatedMonthlyCostInr = resOption.totalMonthlyCostInr;
    } else {
      recommendedHostingKey = "iaas-on-demand";
      recommendedVmSize = costs.cheapestVmSizeOnDemand;
      estimatedMonthlyCostInr = odOption.totalMonthlyCostInr;
    }
    const vmLabel = CLOUD_CONFIG.pricing.iaas[recommendedVmSize].label;
    triggeredRules.push({
      id: "SIZE-1",
      category: "sizing",
      priority: 1,
      title: "Cheapest IaaS Pricing & VM Size",
      condition: "Compare Small / Medium / Large (On-Demand vs Reserved)",
      outcome: `${recommendedHostingKey === "iaas-reserved" ? "Reserved" : "On-Demand"} ${vmLabel}`,
      matchedInputs: [
        `On-Demand best = ₹${odOption.totalMonthlyCostInr.toLocaleString("en-IN")}/mo`,
        `Reserved best = ₹${resOption.totalMonthlyCostInr.toLocaleString("en-IN")}/mo`,
      ],
    });
    reasons.push(
      `Among IaaS options, ${recommendedHostingKey === "iaas-reserved" ? "Reserved" : "On-Demand"} ${vmLabel} delivers the lowest estimated monthly cost.`
    );
  } else if (serviceModel === "SaaS") {
    recommendedHostingKey = "saas";
    const saasOption = costs.options.find((o) => o.key === "saas")!;
    estimatedMonthlyCostInr = saasOption.totalMonthlyCostInr;
    reasons.push(
      `SaaS billing is predictable at ₹${CLOUD_CONFIG.pricing.saas.monthlyPricePerUserInr}/user/month with storage and transfer included.`
    );
  } else {
    recommendedHostingKey = "paas";
    const paasOption = costs.options.find((o) => o.key === "paas")!;
    estimatedMonthlyCostInr = paasOption.totalMonthlyCostInr;
    reasons.push(
      `PaaS requires a peak of ${costs.paasPeakInstances} instance(s) at 70% utilization (₹${CLOUD_CONFIG.pricing.paas.hourlyPriceInr}/hr per instance).`
    );
  }

  // Flag if a cheaper option exists that was NOT selected due to constraints/model fit
  const cheapestOpt = costs.options.find((o) => o.isCheapest);
  if (cheapestOpt && cheapestOpt.key !== recommendedHostingKey) {
    if (!cheapestOpt.isCompatible) {
      reasons.push(
        `Note: ${cheapestOpt.name} appears cheaper mathematically, but was NOT recommended because it conflicts with your stated requirements.`
      );
    }
  }

  // --- 4. ALTERNATIVES & PROS/CONS ---
  const alternatives: ModelAlternative[] = [
    {
      model: "IaaS",
      category: "service",
      compatible: true,
      reason:
        serviceModel === "IaaS"
          ? "Selected — matches your control/residency requirements."
          : "Viable alternative if you later need custom OS tuning or kernel packages.",
      pros: [
        "Full OS, runtime, and networking control",
        "Eligible for 40% Reserved Instance discount and Hybrid pricing",
      ],
      cons: [
        "Higher DevOps effort (patching, security hardening, monitoring)",
        "1-hour scale-up delay on sudden spikes",
      ],
    },
    {
      model: "PaaS",
      category: "service",
      compatible: !workload.requiresOsControl && !strictlyPrivateOnly,
      reason: workload.requiresOsControl
        ? "Excluded — does not allow OS-level access."
        : strictlyPrivateOnly
          ? "Excluded — cloud processing is disallowed."
          : serviceModel === "PaaS"
            ? "Selected — balanced control with minimal operations."
            : "Alternative for faster deployments if OS control is not needed.",
      pros: [
        "Managed OS, patching, and runtime",
        "Predictable ₹6/hr instance pricing with automatic scaling",
      ],
      cons: [
        "No OS-level customization",
        "PaaS auto-scaling adds at most 1 instance/hour during spikes",
      ],
    },
    {
      model: "SaaS",
      category: "service",
      compatible:
        workload.suitableForSaas &&
        !workload.requiresOsControl &&
        !workload.dataMustStayOnCampus,
      reason: workload.requiresOsControl
        ? "Excluded — no OS-level control."
        : workload.dataMustStayOnCampus
          ? "Excluded — vendor hosting conflicts with on-campus data residency."
          : !workload.suitableForSaas
            ? "Excluded — workload not flagged as ready-made SaaS suitable."
            : serviceModel === "SaaS"
              ? "Selected — zero infrastructure management."
              : "Alternative when turnkey features suffice.",
      pros: [
        "Zero servers or scaling to manage",
        "Storage and outbound transfer included in flat per-user fee",
      ],
      cons: [
        "Cost scales linearly with user count (₹150/user/month)",
        "Limited customization and vendor lock-in risk",
      ],
    },
    {
      model: "Public Cloud",
      category: "deployment",
      compatible: !workload.dataMustStayOnCampus,
      reason: workload.dataMustStayOnCampus
        ? "Excluded — data must stay on campus."
        : deploymentModel === "Public Cloud"
          ? "Selected — lowest friction and highest elasticity."
          : "Alternative if multi-institution sharing is not needed.",
      pros: ["Zero upfront CapEx", "Elastic pay-as-you-go scaling"],
      cons: ["Shared multi-tenant infrastructure", "Variable egress bills"],
    },
    {
      model: "Hybrid Cloud",
      category: "deployment",
      compatible: workload.cloudProcessingPermitted || !workload.dataMustStayOnCampus,
      reason: !workload.cloudProcessingPermitted && workload.dataMustStayOnCampus
        ? "Excluded — cloud processing is disallowed."
        : deploymentModel === "Hybrid Cloud"
          ? "Selected — protects campus data while using cloud elasticity."
          : "Useful when splitting sensitive databases and elastic frontends.",
      pros: ["Keeps sensitive records on campus", "Bursts compute to ABES Cloud"],
      cons: ["Higher networking/security setup complexity"],
    },
    {
      model: "Community Cloud",
      category: "deployment",
      compatible: !workload.dataMustStayOnCampus,
      reason: workload.dataMustStayOnCampus
        ? "Excluded — strict on-campus residency required."
        : deploymentModel === "Community Cloud"
          ? "Selected — aligns with multi-institution sharing."
          : "Relevant when partnering with peer institutions.",
      pros: ["Shared governance and compliance costs"],
      cons: ["Coordination overhead across participating institutions"],
    },
    {
      model: "Private Cloud",
      category: "deployment",
      compatible: true,
      reason:
        deploymentModel === "Private Cloud"
          ? "Selected — meets strict on-campus residency rules."
          : "Alternative if compliance later requires full physical isolation.",
      pros: ["Maximum data sovereignty and physical control"],
      cons: [
        "High upfront hardware CapEx (₹2,40,000/server)",
        "Manual capacity planning and maintenance (₹3,000/server/mo)",
      ],
    },
  ];

  const selectedServiceAlt = alternatives.find((a) => a.model === serviceModel);
  const selectedDepAlt = alternatives.find((a) => a.model === deploymentModel);

  return {
    serviceModel,
    deploymentModel,
    recommendedVmSize,
    recommendedHostingKey,
    estimatedMonthlyCostInr,
    reasons,
    triggeredRules,
    alternatives,
    advantages: [
      ...(selectedServiceAlt?.pros ?? []),
      ...(selectedDepAlt?.pros ?? []),
    ],
    disadvantages: [
      ...(selectedServiceAlt?.cons ?? []),
      ...(selectedDepAlt?.cons ?? []),
    ],
  };
}
