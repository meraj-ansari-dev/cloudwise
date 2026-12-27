import { describe, expect, it } from "vitest";
import { CLOUD_CONFIG, getReservedHourlyPrice } from "@/config/cloud.config";
import { calculateBreakEven } from "@/features/break-even/engine";
import {
  calculateRequiredInstances,
  estimateCosts,
} from "@/features/cost-estimation/engine";
import { runFullEstimate } from "@/features/cost-estimation/full-estimate";
import { simulateElasticity } from "@/features/elasticity/engine";
import { optimizeHybridPricing } from "@/features/optimization/engine";
import { recommendArchitecture } from "@/features/recommendation/engine";
import { workloadInputSchema } from "@/features/workload/schemas";
import type { WorkloadInput } from "@/types/cloud.types";

function makeWorkload(overrides: Partial<WorkloadInput> = {}): WorkloadInput {
  return {
    scenarioName: "Test Scenario",
    applicationName: "Test App",
    applicationType: "Custom Workload",
    users: 100,
    storageGb: 0,
    dataTransferGb: 0,
    requiresOsControl: false,
    dataMustStayOnCampus: false,
    suitableForSaas: false,
    sharedAcrossInstitutions: false,
    cloudProcessingPermitted: false,
    hourlyTraffic: Array(24).fill(0),
    ...overrides,
  };
}

describe("Cost Estimation Engine — Known-Value & Boundary Tests", () => {
  it("requires 1 instance for zero traffic", () => {
    expect(calculateRequiredInstances(0, 100)).toBe(1);
    expect(calculateRequiredInstances(0, 200)).toBe(1);
    expect(calculateRequiredInstances(0, 400)).toBe(1);
    expect(calculateRequiredInstances(0, 150)).toBe(1);
  });

  it("uses 1 instance exactly at 70% effective capacity and scales up above it", () => {
    // Small: 100 * 0.7 = 70 req/s
    expect(calculateRequiredInstances(70, 100)).toBe(1);
    expect(calculateRequiredInstances(70.01, 100)).toBe(2);
    expect(calculateRequiredInstances(71, 100)).toBe(2);
    expect(calculateRequiredInstances(140, 100)).toBe(2);
    expect(calculateRequiredInstances(141, 100)).toBe(3);

    // Medium: 200 * 0.7 = 140 req/s
    expect(calculateRequiredInstances(140, 200)).toBe(1);
    expect(calculateRequiredInstances(141, 200)).toBe(2);

    // Large: 400 * 0.7 = 280 req/s
    expect(calculateRequiredInstances(280, 400)).toBe(1);
    expect(calculateRequiredInstances(281, 400)).toBe(2);

    // PaaS: 150 * 0.7 = 105 req/s
    expect(calculateRequiredInstances(105, 150)).toBe(1);
    expect(calculateRequiredInstances(106, 150)).toBe(2);
  });

  it("matches exact hackathon known-value test for zero traffic (Small VM & PaaS)", () => {
    const workload = makeWorkload({ hourlyTraffic: Array(24).fill(0) });
    const result = estimateCosts(workload);

    // Small VM zero traffic
    expect(result.vmBreakdown.small.peakInstances).toBe(1);
    expect(result.vmBreakdown.small.totalDailyInstanceHours).toBe(24);
    expect(result.vmBreakdown.small.onDemandMonthlyComputeInr).toBe(2880);
    expect(result.vmBreakdown.small.reservedMonthlyComputeInr).toBe(1728);

    // PaaS zero traffic
    expect(result.paasPeakInstances).toBe(1);
    expect(result.paasTotalDailyInstanceHours).toBe(24);
    const paasOption = result.options.find((o) => o.key === "paas")!;
    expect(paasOption.computeCostInr).toBe(4320);
  });

  it("calculates all three IaaS VM sizes accurately with storage and transfer", () => {
    // Constant 210 req/s: Small needs 3, Medium needs 2, Large needs 1
    const workload = makeWorkload({
      storageGb: 100, // ₹200
      dataTransferGb: 50, // ₹250
      hourlyTraffic: Array(24).fill(210),
    });
    const res = estimateCosts(workload);

    expect(res.storageCostInr).toBe(200);
    expect(res.transferCostInr).toBe(250);

    // Small: 3 * 24 * ₹4 * 30 = ₹8,640
    expect(res.vmBreakdown.small.peakInstances).toBe(3);
    expect(res.vmBreakdown.small.onDemandMonthlyComputeInr).toBe(8640);
    // Medium: 2 * 24 * ₹8 * 30 = ₹11,520
    expect(res.vmBreakdown.medium.peakInstances).toBe(2);
    expect(res.vmBreakdown.medium.onDemandMonthlyComputeInr).toBe(11520);
    // Large: 1 * 24 * ₹16 * 30 = ₹11,520
    expect(res.vmBreakdown.large.peakInstances).toBe(1);
    expect(res.vmBreakdown.large.onDemandMonthlyComputeInr).toBe(11520);
    expect(res.cheapestVmSizeOnDemand).toBe("small");
  });

  it("applies exact 40% reserved discount billed across 720 hours", () => {
    expect(getReservedHourlyPrice("small")).toBeCloseTo(2.4, 5);
    expect(getReservedHourlyPrice("medium")).toBeCloseTo(4.8, 5);
    expect(getReservedHourlyPrice("large")).toBeCloseTo(9.6, 5);

    const traffic = Array(24).fill(0);
    traffic[12] = 280; // Small needs 4 instances peak, Medium needs 2, Large needs 1
    const res = estimateCosts(makeWorkload({ hourlyTraffic: traffic }));

    expect(res.vmBreakdown.small.reservedMonthlyComputeInr).toBe(
      4 * 4 * 0.6 * CLOUD_CONFIG.parameters.hoursPerMonth
    );
    expect(res.vmBreakdown.medium.reservedMonthlyComputeInr).toBe(
      2 * 8 * 0.6 * CLOUD_CONFIG.parameters.hoursPerMonth
    );
    expect(res.vmBreakdown.large.reservedMonthlyComputeInr).toBe(
      1 * 16 * 0.6 * CLOUD_CONFIG.parameters.hoursPerMonth
    );
  });

  it("applies storage and transfer billing policies correctly across hosting options", () => {
    const workload = makeWorkload({
      users: 100,
      storageGb: 100, // ₹200
      dataTransferGb: 100, // ₹500
      hourlyTraffic: Array(24).fill(50),
    });
    const res = estimateCosts(workload);

    const od = res.options.find((o) => o.key === "iaas-on-demand")!;
    const paas = res.options.find((o) => o.key === "paas")!;
    const saas = res.options.find((o) => o.key === "saas")!;
    const onPrem = res.options.find((o) => o.key === "on-premise")!;

    expect(od.storageCostInr).toBe(200);
    expect(od.transferCostInr).toBe(500);
    expect(paas.storageCostInr).toBe(200);
    expect(paas.transferCostInr).toBe(500);
    expect(saas.storageCostInr).toBe(0);
    expect(saas.transferCostInr).toBe(0);
    expect(saas.computeCostInr).toBe(15000);
    expect(onPrem.storageCostInr).toBe(0);
    expect(onPrem.transferCostInr).toBe(0);
    expect(onPrem.computeCostInr).toBeCloseTo(240000 / 36 + 3000, 1);
  });
});

describe("Zod Workload Validation", () => {
  it("rejects negative storage, transfer, users, or traffic values", () => {
    expect(
      workloadInputSchema.safeParse(makeWorkload({ storageGb: -5 })).success
    ).toBe(false);
    expect(
      workloadInputSchema.safeParse(makeWorkload({ dataTransferGb: -1 })).success
    ).toBe(false);
    expect(
      workloadInputSchema.safeParse(makeWorkload({ users: 0 })).success
    ).toBe(false);
    const badTraffic = Array(24).fill(10);
    badTraffic[5] = -2;
    expect(
      workloadInputSchema.safeParse(makeWorkload({ hourlyTraffic: badTraffic })).success
    ).toBe(false);
  });

  it("rejects traffic arrays with fewer or more than 24 values", () => {
    expect(
      workloadInputSchema.safeParse(makeWorkload({ hourlyTraffic: Array(23).fill(10) }))
        .success
    ).toBe(false);
    expect(
      workloadInputSchema.safeParse(makeWorkload({ hourlyTraffic: Array(25).fill(10) }))
        .success
    ).toBe(false);
    expect(
      workloadInputSchema.safeParse(makeWorkload({ hourlyTraffic: Array(24).fill(10) }))
        .success
    ).toBe(true);
  });
});

describe("Elasticity Simulator — 1-Hour Delay & SLA Breaches", () => {
  it("enforces 1-hour scale-up delay and flags SLA breach hours for IaaS", () => {
    const traffic = Array(24).fill(50); // req = 1 on Small (eff 70)
    traffic[5] = 200; // req = 3 -> breach at hour 5, arrives hour 6
    traffic[6] = 200; // req = 3 -> available = 3 (healthy!)
    traffic[7] = 50; // immediate scale-down back to 1

    const sim = simulateElasticity(traffic, "small");
    expect(sim.points[4].availableInstances).toBe(1);
    expect(sim.points[5].availableInstances).toBe(1);
    expect(sim.points[5].isSlaBreach).toBe(true);
    expect(sim.points[5].isPhysicalCapacityBreach).toBe(true); // 200 > 100
    expect(sim.points[6].availableInstances).toBe(3);
    expect(sim.points[6].isSlaBreach).toBe(false);
    expect(sim.points[6].scalingAction).toBe("scale-up");
    expect(sim.points[7].availableInstances).toBe(1);
    expect(sim.points[7].scalingAction).toBe("scale-down");
    expect(sim.slaBreachHours).toEqual([5]);
  });

  it("caps PaaS scale-up to +1 instance per hour", () => {
    const traffic = Array(24).fill(50); // req = 1 on PaaS (eff 105)
    traffic[2] = 350; // req = 4 (avail 1 -> breach, queues +1)
    traffic[3] = 350; // req = 4 (avail 2 -> breach, queues +1)
    traffic[4] = 350; // req = 4 (avail 3 -> breach, queues +1)
    traffic[5] = 350; // req = 4 (avail 4 -> healthy!)

    const sim = simulateElasticity(traffic, "paas");
    expect(sim.points[2].availableInstances).toBe(1);
    expect(sim.points[3].availableInstances).toBe(2);
    expect(sim.points[4].availableInstances).toBe(3);
    expect(sim.points[5].availableInstances).toBe(4);
    expect(sim.slaBreachHours).toEqual([2, 3, 4]);
  });
});

describe("Hybrid Pricing Optimizer", () => {
  it("finds the exact minimum cost combination across reserved 0..peak", () => {
    // 18 hours at 140 req/s (Small req=2), 6 hours at 280 req/s (Small req=4)
    const traffic = [
      ...Array(18).fill(140),
      ...Array(6).fill(280),
    ];
    const opt = optimizeHybridPricing(traffic);

    // Pure Small On-Demand: (18*2 + 6*4) * 4 * 30 = 60 * 120 = ₹7,200
    // Hybrid Small 2R + peak 2OD: 2*2.4*720 + (6*2)*4*30 = 3456 + 1440 = ₹4,896
    // Pure Small Reserved: 4*2.4*720 = ₹6,912
    expect(opt.byVmSize.small.best.reservedInstances).toBe(2);
    expect(opt.byVmSize.small.best.totalMonthlyComputeInr).toBe(4896);
    expect(opt.optimalMixedMonthlyComputeInr).toBeLessThanOrEqual(
      opt.pureOnDemandMonthlyComputeInr
    );
    expect(opt.optimalMixedMonthlyComputeInr).toBeLessThanOrEqual(
      opt.pureReservedMonthlyComputeInr
    );
  });
});

describe("Break-Even Analysis", () => {
  it("identifies exact break-even month without double-counting amortization", () => {
    // 1 server: ₹2,40,000 upfront + ₹3,000/mo maint.
    // Cloud: ₹13,000/mo -> monthly diff = ₹10,000 -> month 25 on-prem is cheaper (240k+75k=315k < 325k)
    const be = calculateBreakEven({
      cloudMonthlyCostInr: 13000,
      cloudOptionKey: "paas",
      cloudOptionName: "PaaS",
      hourlyTraffic: Array(24).fill(100),
      months: 36,
    });
    expect(be.neverBreaksEven).toBe(false);
    expect(be.onPremiseUpfrontCostInr).toBe(240000);
    expect(be.onPremiseMonthlyMaintenanceInr).toBe(3000);
    expect(be.breakEvenMonth).toBe(25);
  });

  it("reports no break-even when cloud monthly cost <= on-premise maintenance", () => {
    const be = calculateBreakEven({
      cloudMonthlyCostInr: 2500,
      cloudOptionKey: "iaas-reserved",
      cloudOptionName: "Reserved IaaS",
      hourlyTraffic: Array(24).fill(50),
      months: 60,
    });
    expect(be.neverBreaksEven).toBe(true);
    expect(be.breakEvenMonth).toBeNull();
    expect(be.cheaperAtEnd).toBe("cloud");
  });
});

describe("Recommendation Engine — Compliance Rules", () => {
  it("recommends IaaS when OS control is required (never SaaS/PaaS)", () => {
    const w = makeWorkload({ requiresOsControl: true, suitableForSaas: true });
    const rec = recommendArchitecture(w, estimateCosts(w));
    expect(rec.serviceModel).toBe("IaaS");
  });

  it("recommends Private Cloud when data stays on campus and cloud processing is disallowed", () => {
    const w = makeWorkload({
      dataMustStayOnCampus: true,
      cloudProcessingPermitted: false,
      suitableForSaas: true,
    });
    const rec = recommendArchitecture(w, estimateCosts(w));
    expect(rec.deploymentModel).toBe("Private Cloud");
    expect(rec.serviceModel).toBe("IaaS");
    expect(rec.recommendedHostingKey).toBe("on-premise");
  });

  it("recommends Hybrid Cloud when data stays on campus but cloud processing is permitted", () => {
    const w = makeWorkload({
      dataMustStayOnCampus: true,
      cloudProcessingPermitted: true,
      suitableForSaas: true,
    });
    const rec = recommendArchitecture(w, estimateCosts(w));
    expect(rec.deploymentModel).toBe("Hybrid Cloud");
    expect(rec.serviceModel).not.toBe("SaaS");
  });

  it("recommends Community Cloud when shared across institutions without residency restrictions", () => {
    const w = makeWorkload({
      sharedAcrossInstitutions: true,
      dataMustStayOnCampus: false,
    });
    const rec = recommendArchitecture(w, estimateCosts(w));
    expect(rec.deploymentModel).toBe("Community Cloud");
  });

  it("recommends SaaS when turnkey suitable with no OS/residency constraints", () => {
    const w = makeWorkload({
      suitableForSaas: true,
      requiresOsControl: false,
      dataMustStayOnCampus: false,
    });
    const rec = recommendArchitecture(w, estimateCosts(w));
    expect(rec.serviceModel).toBe("SaaS");
    expect(rec.deploymentModel).toBe("Public Cloud");
  });

  it("runs full estimate pipeline independently of any database", () => {
    const full = runFullEstimate(
      makeWorkload({
        users: 500,
        storageGb: 100,
        dataTransferGb: 200,
        hourlyTraffic: Array(24).fill(120),
      })
    );
    expect(full.costEstimation.options).toHaveLength(5);
    expect(full.elasticity.points).toHaveLength(24);
    expect(full.breakEven.timeline.length).toBe(37);
  });
});
