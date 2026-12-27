import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { CLOUD_CONFIG } from "@/config/cloud.config";
import { formatDateTime, formatHourLabel } from "@/lib/utils";
import type { FullEstimateResult } from "@/types/cloud.types";

function pdfInr(amount: number): string {
  // jsPDF built-in Helvetica lacks the ₹ glyph, so we use "INR " for clean rendering
  return `INR ${Math.round(amount).toLocaleString("en-IN")}`;
}

export function exportScenarioPdf(result: FullEstimateResult): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 18;

  const ensureSpace = (needed: number) => {
    if (y + needed > 278) {
      doc.addPage();
      y = 18;
    }
  };

  // Header Banner
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, pageWidth, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("CloudWise Scenario Report", margin, 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    `ABES Cloud Advisor · Config v${result.configVersion} · Generated ${formatDateTime(
      result.calculatedAt
    )}`,
    margin,
    21
  );

  doc.setTextColor(15, 23, 42);
  y = 36;

  // 1. Application & Workload Details
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("1. Workload Configuration", margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "grid",
    headStyles: { fillColor: [30, 58, 138], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    head: [["Field", "Value", "Field", "Value"]],
    body: [
      [
        "Scenario Name",
        result.workload.scenarioName,
        "Application Name",
        result.workload.applicationName,
      ],
      [
        "Application Type",
        result.workload.applicationType,
        "Users",
        result.workload.users.toLocaleString("en-IN"),
      ],
      [
        "Storage (GB)",
        String(result.workload.storageGb),
        "Outbound Transfer (GB/mo)",
        String(result.workload.dataTransferGb),
      ],
      [
        "OS-Level Control",
        result.workload.requiresOsControl ? "Yes" : "No",
        "Data Must Stay On Campus",
        result.workload.dataMustStayOnCampus ? "Yes" : "No",
      ],
      [
        "Suitable for SaaS",
        result.workload.suitableForSaas ? "Yes" : "No",
        "Cloud Processing Permitted",
        result.workload.cloudProcessingPermitted ? "Yes" : "No",
      ],
      [
        "Shared Across Institutions",
        result.workload.sharedAcrossInstitutions ? "Yes" : "No",
        "Average / Peak Traffic",
        `${result.costEstimation.trafficSummary.averageRps} / ${result.costEstimation.trafficSummary.peakRps} req/s`,
      ],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // 2. Simple vector 24-hour Traffic Chart
  ensureSpace(52);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("2. 24-Hour Traffic Profile (req/s)", margin, y);
  y += 5;

  const chartX = margin;
  const chartY = y;
  const chartW = pageWidth - margin * 2;
  const chartH = 34;
  const maxRps = Math.max(10, ...result.workload.hourlyTraffic);

  doc.setDrawColor(203, 213, 225);
  doc.rect(chartX, chartY, chartW, chartH);

  const barSlot = chartW / 24;
  const barW = barSlot * 0.68;
  result.workload.hourlyTraffic.forEach((rps, hour) => {
    const h = (rps / maxRps) * (chartH - 6);
    const bx = chartX + hour * barSlot + (barSlot - barW) / 2;
    const by = chartY + chartH - h - 1;
    doc.setFillColor(
      hour === result.costEstimation.trafficSummary.peakHour ? 79 : 59,
      hour === result.costEstimation.trafficSummary.peakHour ? 70 : 130,
      hour === result.costEstimation.trafficSummary.peakHour ? 229 : 246
    );
    doc.rect(bx, by, barW, Math.max(0.5, h), "F");
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  for (let h = 0; h < 24; h += 3) {
    doc.text(formatHourLabel(h), chartX + h * barSlot + 1, chartY + chartH + 4);
  }
  doc.text(`Peak: ${maxRps} req/s at ${formatHourLabel(result.costEstimation.trafficSummary.peakHour)}`, chartX, chartY + chartH + 8);
  doc.setTextColor(15, 23, 42);
  y = chartY + chartH + 14;

  // 3. Architecture Recommendation
  ensureSpace(40);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("3. Architecture Recommendation", margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "grid",
    headStyles: { fillColor: [67, 56, 202], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    head: [["Attribute", "Recommendation"]],
    body: [
      ["Service Model", result.recommendation.serviceModel],
      ["Deployment Model", result.recommendation.deploymentModel],
      [
        "Recommended Instance / Size",
        result.recommendation.recommendedVmSize
          ? CLOUD_CONFIG.pricing.iaas[result.recommendation.recommendedVmSize].label
          : result.recommendation.serviceModel === "PaaS"
            ? "PaaS Instance (150 req/s)"
            : result.recommendation.serviceModel === "SaaS"
              ? "Per-User Subscription"
              : "On-Premise Server (400 req/s)",
      ],
      [
        "Estimated Monthly Cost",
        pdfInr(result.recommendation.estimatedMonthlyCostInr),
      ],
      ["Reasons", result.recommendation.reasons.join(" ")],
      [
        "Triggered Rules",
        result.recommendation.triggeredRules
          .map((r) => `${r.id}: ${r.title} -> ${r.outcome}`)
          .join("; "),
      ],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // 4. Monthly Cost Comparison
  ensureSpace(48);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("4. Monthly Cost Comparison (5 Hosting Options)", margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "striped",
    headStyles: { fillColor: [30, 58, 138], fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    head: [["Option", "Compute", "Storage", "Transfer", "Total/mo", "Annual", "Compatible"]],
    body: result.costEstimation.options.map((o) => [
      o.name,
      pdfInr(o.computeCostInr),
      pdfInr(o.storageCostInr),
      pdfInr(o.transferCostInr),
      pdfInr(o.totalMonthlyCostInr),
      pdfInr(o.totalAnnualCostInr),
      o.isCompatible ? "Yes" : "No",
    ]),
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // 5. Elasticity & SLA Breaches
  ensureSpace(40);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(`5. Elasticity Simulation (${result.elasticity.targetLabel})`, margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "grid",
    headStyles: { fillColor: [30, 58, 138], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    head: [["Metric", "Value", "Metric", "Value"]],
    body: [
      ["Peak Instances", String(result.elasticity.peakInstances), "Scale-Up / Down Events", `${result.elasticity.scaleUpEvents} / ${result.elasticity.scaleDownEvents}`],
      ["Fixed Instance-Hours/day", String(result.elasticity.totalFixedInstanceHours), "Over-Provisioning Waste", `${result.elasticity.overProvisioningWastePct}%`],
      ["Required Instance-Hours/day", String(result.elasticity.totalRequiredInstanceHours), "Actual Simulated Inst-Hrs/day", String(result.elasticity.totalActualInstanceHours)],
      ["Fixed Monthly Cost", pdfInr(result.elasticity.fixedMonthlyCostInr), "Ideal Elastic Cost", pdfInr(result.elasticity.idealElasticMonthlyCostInr)],
      ["Actual Simulated Cost", pdfInr(result.elasticity.actualSimulatedMonthlyCostInr), "Ideal Scaling Savings", pdfInr(result.elasticity.idealMonthlyScalingSavingsInr)],
      [
        "SLA Breach Hours",
        result.elasticity.slaBreachHours.length > 0
          ? result.elasticity.slaBreachHours.map(formatHourLabel).join(", ")
          : "None (0 breaches)",
        "Physical Capacity Breaches",
        result.elasticity.physicalBreachHours.length > 0
          ? result.elasticity.physicalBreachHours.map(formatHourLabel).join(", ")
          : "None",
      ],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // 6. Hybrid Pricing Optimizer & Break-Even Analysis
  ensureSpace(44);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("6. Hybrid Pricing Strategy & Break-Even Analysis", margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "grid",
    headStyles: { fillColor: [67, 56, 202], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    head: [["Optimization Metric", "Result"]],
    body: [
      ["Optimal Hybrid VM Size", result.hybridOptimization.optimalVmLabel],
      [
        "Recommended Mix",
        `${result.hybridOptimization.optimalReservedInstances} Reserved + up to ${result.hybridOptimization.peakOnDemandInstances} On-Demand`,
      ],
      [
        "Mixed Monthly Compute Cost",
        pdfInr(result.hybridOptimization.optimalMixedMonthlyComputeInr),
      ],
      [
        "Savings vs Pure On-Demand / Pure Reserved",
        `${pdfInr(result.hybridOptimization.savingsVsOnDemandInr)} (${result.hybridOptimization.savingsVsOnDemandPct}%) / ${pdfInr(result.hybridOptimization.savingsVsReservedInr)} (${result.hybridOptimization.savingsVsReservedPct}%)`,
      ],
      [
        "Break-Even Comparison",
        `${result.breakEven.cloudOptionName} (${pdfInr(result.breakEven.cloudMonthlyCostInr)}/mo) vs On-Prem (${result.breakEven.onPremiseServerCount} server(s), ${pdfInr(result.breakEven.onPremiseUpfrontCostInr)} upfront + ${pdfInr(result.breakEven.onPremiseMonthlyMaintenanceInr)}/mo)`,
      ],
      ["Break-Even Outcome", result.breakEven.reason],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // 7. Calculation Assumptions
  ensureSpace(50);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("7. Calculation Assumptions & Policies", margin, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  for (const assumption of CLOUD_CONFIG.assumptions) {
    const lines = doc.splitTextToSize(`• ${assumption}`, pageWidth - margin * 2);
    ensureSpace(lines.length * 4 + 2);
    doc.text(lines, margin, y);
    y += lines.length * 3.8 + 1;
  }

  const safeSlug = result.workload.scenarioName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);

  doc.save(`cloudwise-${safeSlug || "scenario"}-report.pdf`);
}
