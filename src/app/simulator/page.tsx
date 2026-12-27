"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Layers,
  Minus,
} from "lucide-react";
import { useWorkload } from "@/components/shared/workload-context";
import { TermTooltip } from "@/components/shared/term-tooltip";
import {
  ElasticityLineChart,
  HybridDistributionChart,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VM_SIZE_ORDER, type VmSizeKey } from "@/config/cloud.config";
import { formatHourLabel, formatINR, formatPercent } from "@/lib/utils";
import type { SimulationTarget } from "@/types/cloud.types";

const TARGET_OPTIONS: Array<{ key: SimulationTarget; label: string }> = [
  { key: "small", label: "Small VM (100 req/s)" },
  { key: "medium", label: "Medium VM (200 req/s)" },
  { key: "large", label: "Large VM (400 req/s)" },
  { key: "paas", label: "PaaS (150 req/s, +1/hr max)" },
];

export default function SimulatorPage() {
  const { workload, estimate } = useWorkload();
  const [target, setTarget] = React.useState<SimulationTarget>(
    estimate.elasticity.target
  );
  const [hybridVmTab, setHybridVmTab] = React.useState<VmSizeKey>(
    estimate.hybridOptimization.optimalVmSize
  );

  const sim = estimate.elasticityByTarget[target];
  const hybrid = estimate.hybridOptimization;
  const vmHybrid = hybrid.byVmSize[hybridVmTab];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            Elasticity Simulator &amp; Hybrid Optimizer
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            24-hour scaling simulation for <strong>{workload.scenarioName}</strong> with mandatory 1-hour scale-up delay and SLA breach detection.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TARGET_OPTIONS.map((opt) => (
            <Button
              key={opt.key}
              size="sm"
              variant={target === opt.key ? "default" : "outline"}
              onClick={() => setTarget(opt.key)}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Warning banner when SLA breaches occur */}
      {sim.slaBreachHours.length > 0 ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <div className="space-y-1">
            <p className="font-semibold">
              {sim.slaBreachHours.length} SLA Breach Hour
              {sim.slaBreachHours.length === 1 ? "" : "s"} Detected on {sim.targetLabel}
            </p>
            <p className="text-xs">
              Hours exceeding 70% target utilization:{" "}
              <span className="font-mono font-semibold">
                {sim.slaBreachHours.map(formatHourLabel).join(", ")}
              </span>
              .{" "}
              {sim.physicalBreachHours.length > 0 && (
                <>
                  <strong>Physical 100% capacity exceeded at:</strong>{" "}
                  <span className="font-mono font-semibold">
                    {sim.physicalBreachHours.map(formatHourLabel).join(", ")}
                  </span>
                  .
                </>
              )}{" "}
              Under-provisioning caused by the 1-hour scale-up delay is flagged as a service failure, never presented as successful cost savings.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <p>
            Zero SLA breaches on <strong>{sim.targetLabel}</strong>! Capacity stayed within the 70% target utilization threshold across all 24 hours.
          </p>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Peak / Avg Instances</CardDescription>
            <CardTitle className="text-xl">
              {sim.peakInstances} / {sim.averageAvailableInstances}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Eff. cap: {sim.effectiveCapacityPerInstanceRps} req/s each
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1">
              Over-Provisioning Waste
              <TermTooltip term="Over-Provisioning Waste" />
            </CardDescription>
            <CardTitle className="text-xl">
              {formatPercent(sim.overProvisioningWastePct)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {sim.totalFixedInstanceHours - sim.totalRequiredInstanceHours} idle inst-hrs/day
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Fixed Monthly Cost</CardDescription>
            <CardTitle className="text-xl">
              {formatINR(sim.fixedMonthlyCostInr)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {sim.totalFixedInstanceHours} fixed inst-hrs/day
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Ideal Elastic Cost</CardDescription>
            <CardTitle className="text-xl text-primary">
              {formatINR(sim.idealElasticMonthlyCostInr)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-emerald-600 dark:text-emerald-400">
            Saves {formatINR(sim.idealMonthlyScalingSavingsInr)}/mo
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Actual Simulated Billed</CardDescription>
            <CardTitle className="text-xl">
              {formatINR(sim.actualSimulatedMonthlyCostInr)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {sim.totalActualInstanceHours} billed inst-hrs/day · {sim.scaleUpEvents}↑ /{" "}
            {sim.scaleDownEvents}↓
          </CardContent>
        </Card>
      </div>

      {/* Main Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            Required vs. Actual Available vs. Fixed Peak Instances
          </CardTitle>
          <CardDescription>
            Red dots mark SLA breach hours where actual available instances fall below required instances (1-hour scale-up delay).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ElasticityLineChart simulation={sim} height={330} />
        </CardContent>
      </Card>

      {/* Hourly Timeline Table */}
      <Card>
        <CardHeader>
          <CardTitle>24-Hour Scaling Timeline</CardTitle>
          <CardDescription>
            Inspect every hour&apos;s traffic, queued scale-up arrivals, capacity headroom, and SLA status.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-card z-10 border-b border-border text-left uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Hour</th>
                  <th className="py-2 px-2 text-right">Traffic (req/s)</th>
                  <th className="py-2 px-2 text-right">Required</th>
                  <th className="py-2 px-2 text-right">Available</th>
                  <th className="py-2 px-2 text-right">Fixed</th>
                  <th className="py-2 px-2 text-right">Eff. Cap (70%)</th>
                  <th className="py-2 px-2 text-right">Phys. Cap</th>
                  <th className="py-2 px-2">Event</th>
                  <th className="py-2 pl-2">SLA Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {sim.points.map((pt) => (
                  <tr
                    key={pt.hour}
                    className={
                      pt.isSlaBreach
                        ? "bg-red-50/70 dark:bg-red-950/30"
                        : undefined
                    }
                  >
                    <td className="py-2 pr-3 font-mono font-medium">{pt.hourLabel}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{pt.trafficRps}</td>
                    <td className="py-2 px-2 text-right tabular-nums font-medium">
                      {pt.requiredInstances}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums font-semibold text-primary">
                      {pt.availableInstances}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums text-muted-foreground">
                      {pt.fixedInstances}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums">
                      {pt.effectiveCapacityRps}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums text-muted-foreground">
                      {pt.physicalCapacityRps}
                    </td>
                    <td className="py-2 px-2">
                      {pt.scalingAction === "scale-up" ? (
                        <Badge variant="default">
                          <ArrowUpRight className="h-3 w-3" />+{pt.scalingDelta}
                        </Badge>
                      ) : pt.scalingAction === "scale-down" ? (
                        <Badge variant="secondary">
                          <ArrowDownRight className="h-3 w-3" />
                          {pt.scalingDelta}
                        </Badge>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <Minus className="h-3 w-3" />
                          {pt.scalingAction === "init" ? "Init" : "Hold"}
                        </span>
                      )}
                    </td>
                    <td className="py-2 pl-2">
                      {pt.isPhysicalCapacityBreach ? (
                        <Badge variant="destructive">Physical Breach</Badge>
                      ) : pt.isSlaBreach ? (
                        <Badge variant="warning">SLA Breach (-{pt.deficitInstances})</Badge>
                      ) : (
                        <Badge variant="success">Healthy</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground space-y-1">
            <p className="font-semibold text-foreground">Simulation Policy Assumptions</p>
            <ul className="list-disc pl-4 space-y-0.5">
              {sim.assumptions.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* BONUS: Hybrid Pricing Optimizer */}
      <Card className="border-indigo-200 dark:border-indigo-900">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Hybrid Pricing Optimizer (Reserved Base + On-Demand Peak)
              </CardTitle>
              <CardDescription>
                Evaluates every reserved instance count from 0 to peak across Small, Medium, and Large VMs.
              </CardDescription>
            </div>
            <Badge variant="indigo">Bonus Feature</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-900 dark:bg-indigo-950/30">
              <p className="text-xs text-muted-foreground">Optimal Strategy</p>
              <p className="mt-1 text-lg font-bold text-indigo-700 dark:text-indigo-300">
                {hybrid.optimalVmLabel}
              </p>
              <p className="text-xs text-muted-foreground">
                {hybrid.optimalReservedInstances} Reserved + up to{" "}
                {hybrid.peakOnDemandInstances} OD
              </p>
            </div>
            <div className="rounded-xl border border-border p-4">
              <p className="text-xs text-muted-foreground">Mixed Monthly Compute</p>
              <p className="mt-1 text-lg font-bold">
                {formatINR(hybrid.optimalMixedMonthlyComputeInr)}
              </p>
              <p className="text-xs text-muted-foreground">
                Total w/ storage &amp; transfer: {formatINR(hybrid.optimalMixedTotalMonthlyInr)}
              </p>
            </div>
            <div className="rounded-xl border border-border p-4">
              <p className="text-xs text-muted-foreground">Savings vs. Pure On-Demand</p>
              <p className="mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                {formatINR(hybrid.savingsVsOnDemandInr)}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatPercent(hybrid.savingsVsOnDemandPct)} lower than{" "}
                {formatINR(hybrid.pureOnDemandMonthlyComputeInr)}
              </p>
            </div>
            <div className="rounded-xl border border-border p-4">
              <p className="text-xs text-muted-foreground">Savings vs. Pure Reserved</p>
              <p className="mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                {formatINR(hybrid.savingsVsReservedInr)}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatPercent(hybrid.savingsVsReservedPct)} lower than{" "}
                {formatINR(hybrid.pureReservedMonthlyComputeInr)}
              </p>
            </div>
          </div>

          <Tabs
            value={hybridVmTab}
            onValueChange={(v) => setHybridVmTab(v as VmSizeKey)}
          >
            <TabsList>
              {VM_SIZE_ORDER.map((vmKey) => (
                <TabsTrigger key={vmKey} value={vmKey} className="gap-1.5">
                  <Cpu className="h-3.5 w-3.5" />
                  {hybrid.byVmSize[vmKey].label}
                  {hybrid.optimalVmSize === vmKey && (
                    <Badge variant="indigo" className="ml-1 px-1.5 py-0 text-[10px]">
                      Best
                    </Badge>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value={hybridVmTab} className="space-y-4">
              <HybridDistributionChart schedule={vmHybrid.best.hourlySchedule} />

              <div className="overflow-x-auto max-h-[260px] overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-card border-b border-border text-left uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Reserved Count</th>
                      <th className="py-2 px-2 text-right">Peak On-Demand</th>
                      <th className="py-2 px-2 text-right">Reserved Cost/mo</th>
                      <th className="py-2 px-2 text-right">On-Demand Cost/mo</th>
                      <th className="py-2 px-2 text-right">Total Compute/mo</th>
                      <th className="py-2 pl-2">Plan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {vmHybrid.candidates.map((cand) => {
                      const isBest =
                        cand.reservedInstances === vmHybrid.best.reservedInstances;
                      return (
                        <tr
                          key={cand.reservedInstances}
                          className={
                            isBest ? "bg-indigo-50/70 dark:bg-indigo-950/30 font-medium" : undefined
                          }
                        >
                          <td className="py-2 pr-3 tabular-nums">
                            {cand.reservedInstances} reserved
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums">
                            {cand.peakOnDemandInstances} OD
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums">
                            {formatINR(cand.monthlyReservedComputeInr)}
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums">
                            {formatINR(cand.monthlyOnDemandComputeInr)}
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums font-semibold">
                            {formatINR(cand.totalMonthlyComputeInr)}
                          </td>
                          <td className="py-2 pl-2">
                            {isBest ? (
                              <Badge variant="indigo">Optimal</Badge>
                            ) : cand.reservedInstances === 0 ? (
                              <Badge variant="secondary">Pure OD</Badge>
                            ) : cand.reservedInstances === vmHybrid.peakInstances ? (
                              <Badge variant="outline">Pure Res.</Badge>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
