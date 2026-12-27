"use client";

import * as React from "react";
import { CheckCircle2, Info, TrendingUp } from "lucide-react";
import { useWorkload } from "@/components/shared/workload-context";
import { TermTooltip } from "@/components/shared/term-tooltip";
import { BreakEvenChart } from "@/components/charts/cloud-charts";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { calculateBreakEven } from "@/features/break-even/engine";
import { formatINR, formatPercent } from "@/lib/utils";
import type { HostingOptionKey } from "@/types/cloud.types";

export default function BreakEvenPage() {
  const { workload, estimate, breakEvenMonths, setBreakEvenMonths } = useWorkload();
  const cloudOptions = estimate.costEstimation.options.filter(
    (o) => o.key !== "on-premise"
  );

  const [selectedOptionKey, setSelectedOptionKey] = React.useState<HostingOptionKey>(
    estimate.breakEven.cloudOptionKey !== "on-premise"
      ? estimate.breakEven.cloudOptionKey
      : "iaas-on-demand"
  );

  const selectedOption =
    cloudOptions.find((o) => o.key === selectedOptionKey) ?? cloudOptions[0];

  const analysis = calculateBreakEven({
    cloudMonthlyCostInr: selectedOption.totalMonthlyCostInr,
    cloudOptionKey: selectedOption.key,
    cloudOptionName: selectedOption.name,
    hourlyTraffic: workload.hourlyTraffic,
    months: breakEvenMonths,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
          Cloud vs. On-Premise Break-Even Analysis
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Cumulative cost comparison for <strong>{workload.scenarioName}</strong>. Upfront hardware investment is NEVER double-counted with amortized monthly fees.
        </p>
      </div>

      {/* Controls */}
      <Card>
        <CardContent className="p-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="cloud-opt">Cloud Option to Compare</Label>
            <select
              id="cloud-opt"
              className="flex h-10 w-full rounded-lg border border-input bg-card px-3 py-1 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={selectedOption.key}
              onChange={(e) =>
                setSelectedOptionKey(e.target.value as HostingOptionKey)
              }
            >
              {cloudOptions.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.name} ({formatINR(o.totalMonthlyCostInr)}/mo)
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="horizon-months">
              Analysis Period: <strong>{breakEvenMonths} months</strong> (
              {(breakEvenMonths / 12).toFixed(1)} yrs)
            </Label>
            <input
              id="horizon-months"
              type="range"
              min={6}
              max={120}
              step={1}
              value={breakEvenMonths}
              onChange={(e) => setBreakEvenMonths(Number(e.target.value))}
              className="w-full accent-blue-600 mt-2.5"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="horizon-num">Exact Months (1–120)</Label>
            <Input
              id="horizon-num"
              type="number"
              min={1}
              max={120}
              value={breakEvenMonths}
              onChange={(e) => {
                const v = Math.min(120, Math.max(1, Number(e.target.value) || 36));
                setBreakEvenMonths(v);
              }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Summary Banner */}
      <div
        className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
          analysis.neverBreaksEven
            ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
            : "border-indigo-200 bg-indigo-50/70 text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-100"
        }`}
      >
        {analysis.neverBreaksEven ? (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
        )}
        <div>
          <p className="font-semibold">
            {analysis.neverBreaksEven
              ? "No Break-Even Occurs (Cloud Remains Cheaper Indefinitely)"
              : analysis.breakEvenMonth && analysis.breakEvenMonth <= analysis.months
                ? `Break-Even at Month ${analysis.breakEvenMonth}`
                : `No Break-Even Within ${analysis.months} Months`}
          </p>
          <p className="mt-0.5 text-xs opacity-90">{analysis.reason}</p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1">
              Break-Even Month
              <TermTooltip term="Break-Even Month" />
            </CardDescription>
            <CardTitle className="text-2xl">
              {analysis.neverBreaksEven
                ? "Never"
                : analysis.breakEvenMonth
                  ? `Month ${analysis.breakEvenMonth}`
                  : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {analysis.onPremiseServerCount} server(s) × 400 req/s cap.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Hardware CapEx (Upfront)</CardDescription>
            <CardTitle className="text-2xl">
              {formatINR(analysis.onPremiseUpfrontCostInr)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            + {formatINR(analysis.onPremiseMonthlyMaintenanceInr)}/mo maintenance
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Cloud Total @ M{analysis.months}</CardDescription>
            <CardTitle className="text-2xl text-primary">
              {formatINR(analysis.cloudTotalAtEndInr)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {formatINR(analysis.cloudMonthlyCostInr)}/mo recurring
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>On-Prem Total @ M{analysis.months}</CardDescription>
            <CardTitle className="text-2xl">
              {formatINR(analysis.onPremiseTotalAtEndInr)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs">
            {analysis.cheaperAtEnd === "cloud" ? (
              <Badge variant="success">
                Cloud saves {formatINR(analysis.savingsAtEndInr)} (
                {formatPercent(analysis.savingsAtEndPct)})
              </Badge>
            ) : analysis.cheaperAtEnd === "on-premise" ? (
              <Badge variant="warning">
                On-Prem saves {formatINR(Math.abs(analysis.savingsAtEndInr))} (
                {formatPercent(analysis.savingsAtEndPct)})
              </Badge>
            ) : (
              <Badge variant="secondary">Exact Tie</Badge>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" />
            Cumulative Cost Trajectory (Month 0 to Month {analysis.months})
          </CardTitle>
          <CardDescription>
            On-premise starts at {formatINR(analysis.onPremiseUpfrontCostInr)} (one-time) and grows at {formatINR(analysis.onPremiseMonthlyMaintenanceInr)}/month.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BreakEvenChart analysis={analysis} height={350} />
        </CardContent>
      </Card>
    </div>
  );
}
