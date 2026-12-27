"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Download,
  IndianRupee,
  Layers,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkload } from "@/components/shared/workload-context";
import { TermTooltip } from "@/components/shared/term-tooltip";
import {
  CostBreakdownStackedChart,
  CostComparisonBarChart,
  TrafficAreaChart,
} from "@/components/charts/cloud-charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { exportScenarioPdf } from "@/features/reports/pdf-export";
import { formatHour12, formatINR, formatPercent } from "@/lib/utils";
import { CLOUD_CONFIG } from "@/config/cloud.config";

export function OverviewDashboard() {
  const { workload, estimate } = useWorkload();
  const { costEstimation, recommendation, elasticity, hybridOptimization, breakEven } =
    estimate;

  const cheapestOption = costEstimation.options.find((o) => o.isCheapest);
  const cheapestCompatible = costEstimation.options.find(
    (o) => o.key === costEstimation.cheapestCompatibleOptionKey
  );

  const handleExportPdf = () => {
    try {
      exportScenarioPdf(estimate);
      toast.success("PDF scenario report downloaded.");
    } catch (error) {
      console.error(error);
      toast.error("Failed to generate PDF report.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <Badge variant="indigo">{workload.applicationType}</Badge>
            <Badge variant="secondary">Active Draft</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            {workload.scenarioName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {workload.applicationName} · {workload.users.toLocaleString("en-IN")} users ·{" "}
            {workload.storageGb} GB storage · {workload.dataTransferGb} GB/mo outbound transfer
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportPdf}>
            <Download className="h-4 w-4" />
            Export PDF
          </Button>
          <Button size="sm" asChild>
            <Link href="/estimator">
              <Calculator className="h-4 w-4" />
              Configure Workload
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              Recommended Model
              <TermTooltip term={recommendation.serviceModel} />
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-primary">
              {recommendation.serviceModel}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" />
              <span>{recommendation.deploymentModel}</span>
              <TermTooltip term={recommendation.deploymentModel} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              Estimated Monthly Cost
              <IndianRupee className="h-3.5 w-3.5" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {formatINR(recommendation.estimatedMonthlyCostInr)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {formatINR(recommendation.estimatedMonthlyCostInr * 12)}/year ·{" "}
            {recommendation.recommendedVmSize
              ? `${CLOUD_CONFIG.pricing.iaas[recommendation.recommendedVmSize].label}`
              : recommendation.serviceModel}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              Optimal Hybrid Mix
              <TermTooltip term="Reserved Instance" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {formatINR(hybridOptimization.optimalMixedMonthlyComputeInr)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {hybridOptimization.optimalReservedInstances} Reserved + up to{" "}
            {hybridOptimization.peakOnDemandInstances} OD ({hybridOptimization.optimalVmLabel})
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              SLA Breach Hours (24h)
              <TermTooltip term="SLA Breach" />
            </CardDescription>
            <CardTitle
              className={`text-2xl font-bold ${
                elasticity.slaBreachHours.length > 0
                  ? "text-destructive"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {elasticity.slaBreachHours.length} hr
              {elasticity.slaBreachHours.length === 1 ? "" : "s"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Target: {elasticity.targetLabel} · Waste:{" "}
            {formatPercent(elasticity.overProvisioningWastePct)}
          </CardContent>
        </Card>
      </div>

      {/* Recommendation + Reasons Banner */}
      <Card className="border-primary/25 bg-primary/[0.02]">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <CardTitle>Architecture Recommendation &amp; Reasoning</CardTitle>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/how-we-decide">
                How We Decide <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
          <CardDescription>
            Deterministic, explainable recommendation derived from your compliance and control inputs.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-2.5">
            {recommendation.reasons.map((reason, idx) => (
              <div key={idx} className="flex items-start gap-2.5 text-sm">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <p className="text-foreground/90">{reason}</p>
              </div>
            ))}
            {cheapestOption &&
              cheapestOption.key !== recommendation.recommendedHostingKey && (
                <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/80 dark:bg-amber-950/40 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>
                    <strong>Cheapest vs. Recommended:</strong> {cheapestOption.name} (
                    {formatINR(cheapestOption.totalMonthlyCostInr)}/mo) is the lowest
                    mathematical cost, while{" "}
                    <strong>
                      {recommendation.serviceModel} ({recommendation.deploymentModel})
                    </strong>{" "}
                    best satisfies your stated workload requirements.
                  </p>
                </div>
              )}
          </div>

          <div className="space-y-2 rounded-lg border border-border bg-card p-3.5 text-xs">
            <p className="font-semibold text-foreground">Triggered Rules</p>
            {recommendation.triggeredRules.map((rule) => (
              <div key={rule.id} className="flex items-start justify-between gap-2 border-t border-border/60 pt-2">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-primary">
                    {rule.id}
                  </span>
                  <p className="text-muted-foreground">{rule.title}</p>
                </div>
                <Badge variant="outline">{rule.outcome}</Badge>
              </div>
            ))}
            {cheapestCompatible && (
              <div className="border-t border-border/60 pt-2 text-muted-foreground">
                Cheapest compatible:{" "}
                <span className="font-semibold text-foreground">
                  {cheapestCompatible.name}
                </span>{" "}
                ({formatINR(cheapestCompatible.totalMonthlyCostInr)}/mo)
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Cost Comparison Charts */}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              Monthly Cost Comparison (5 Options)
            </CardTitle>
            <CardDescription>
              Indigo marks the recommended hosting model; muted bars conflict with stated restrictions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CostComparisonBarChart
              options={costEstimation.options}
              recommendedKey={recommendation.recommendedHostingKey}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Stacked Cost Breakdown</CardTitle>
            <CardDescription>
              Compute/Subscription vs. Storage (₹2/GB/mo) vs. Outbound Transfer (₹5/GB).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CostBreakdownStackedChart options={costEstimation.options} />
          </CardContent>
        </Card>
      </div>

      {/* Detailed Comparison Table */}
      <Card>
        <CardHeader>
          <CardTitle>Hosting Options Breakdown</CardTitle>
          <CardDescription>
            Baseline estimates use required instance-hours × 30 days. Storage &amp; transfer follow ABES Cloud policies.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="py-2.5 pr-4">Option</th>
                  <th className="py-2.5 px-3 text-right">Compute / Sub.</th>
                  <th className="py-2.5 px-3 text-right">Storage</th>
                  <th className="py-2.5 px-3 text-right">Transfer</th>
                  <th className="py-2.5 px-3 text-right">Monthly Total</th>
                  <th className="py-2.5 px-3 text-right">Annual Total</th>
                  <th className="py-2.5 px-3 text-right">vs. Cheapest</th>
                  <th className="py-2.5 pl-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {costEstimation.options.map((opt) => {
                  const isRec = opt.key === recommendation.recommendedHostingKey;
                  return (
                    <tr
                      key={opt.key}
                      className={isRec ? "bg-primary/[0.04]" : undefined}
                    >
                      <td className="py-3 pr-4">
                        <div className="font-medium text-foreground">{opt.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {opt.instanceLabel}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        {formatINR(opt.computeCostInr)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-muted-foreground">
                        {formatINR(opt.storageCostInr)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-muted-foreground">
                        {formatINR(opt.transferCostInr)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold tabular-nums">
                        {formatINR(opt.totalMonthlyCostInr)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-muted-foreground">
                        {formatINR(opt.totalAnnualCostInr)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-xs">
                        {opt.isCheapest ? (
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            Cheapest
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            +{formatINR(opt.differenceFromCheapestInr)} (+
                            {opt.differenceFromCheapestPct}%)
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-3">
                        <div className="flex flex-wrap gap-1">
                          {isRec && <Badge variant="indigo">Recommended</Badge>}
                          {opt.isCompatible ? (
                            <Badge variant="success">Compatible</Badge>
                          ) : (
                            <Badge variant="destructive">Conflict</Badge>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Policy note: ABES Cloud storage (₹{CLOUD_CONFIG.pricing.storagePerGbMonthInr}/GB/mo) and
            data transfer (₹{CLOUD_CONFIG.pricing.dataTransferOutPerGbInr}/GB) apply to IaaS and PaaS.
            SaaS includes them in the flat subscription; on-premise has no additional specified storage/transfer charges.
          </p>
        </CardContent>
      </Card>

      {/* Traffic Preview + Quick Actions */}
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>24-Hour Workload Traffic Profile (Simulated)</CardTitle>
            <CardDescription>
              Average {costEstimation.trafficSummary.averageRps} req/s · Peak{" "}
              {costEstimation.trafficSummary.peakRps} req/s at{" "}
              {formatHour12(costEstimation.trafficSummary.peakHour)} · Minimum{" "}
              {costEstimation.trafficSummary.minRps} req/s
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TrafficAreaChart
              hourlyTraffic={workload.hourlyTraffic}
              peakHour={costEstimation.trafficSummary.peakHour}
              height={240}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Next Analysis Steps</CardTitle>
            <CardDescription>Explore elasticity, savings, and sharing.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link
              href="/simulator"
              className="flex items-center justify-between rounded-lg border border-border p-3 transition-colors hover:bg-muted"
            >
              <div className="flex items-center gap-3">
                <Activity className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-sm font-medium">Elasticity Simulator</p>
                  <p className="text-xs text-muted-foreground">
                    1-hr delay &amp; {elasticity.slaBreachHours.length} SLA breach(es)
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>

            <Link
              href="/break-even"
              className="flex items-center justify-between rounded-lg border border-border p-3 transition-colors hover:bg-muted"
            >
              <div className="flex items-center gap-3">
                <TrendingUp className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <p className="text-sm font-medium">Break-even Analysis</p>
                  <p className="text-xs text-muted-foreground">
                    {breakEven.neverBreaksEven
                      ? "Cloud stays cheaper"
                      : breakEven.breakEvenMonth
                        ? `Month ${breakEven.breakEvenMonth} crossover`
                        : "Outside window"}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>

            <Link
              href="/scenarios"
              className="flex items-center justify-between rounded-lg border border-border p-3 transition-colors hover:bg-muted"
            >
              <div className="flex items-center gap-3">
                <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-sm font-medium">Save &amp; Share Scenario</p>
                  <p className="text-xs text-muted-foreground">
                    Persist to Neon PostgreSQL &amp; compare
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
