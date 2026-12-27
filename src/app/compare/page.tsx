"use client";

import * as React from "react";
import { GitCompare, Share2 } from "lucide-react";
import { toast } from "sonner";
import { ScenarioCompareChart } from "@/components/charts/cloud-charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { runFullEstimate } from "@/features/cost-estimation/full-estimate";
import { buildScenarioComparison } from "@/features/scenarios/comparison";
import { TRAFFIC_TEMPLATES } from "@/features/workload/templates";
import { formatINR, formatPercent } from "@/lib/utils";
import type { ScenarioRecord } from "@/types/cloud.types";

const TEMPLATE_OPTIONS = TRAFFIC_TEMPLATES.map((tpl) => ({
  id: `tpl:${tpl.id}`,
  label: `[Template] ${tpl.applicationType}`,
  result: runFullEstimate({
    scenarioName: tpl.applicationType,
    ...tpl.defaults,
    hourlyTraffic: [...tpl.defaults.hourlyTraffic],
  }),
}));

export default function ComparePage() {
  const [saved, setSaved] = React.useState<ScenarioRecord[]>([]);
  const [selectedA, setSelectedA] = React.useState<string>(TEMPLATE_OPTIONS[0].id);
  const [selectedB, setSelectedB] = React.useState<string>(TEMPLATE_OPTIONS[1].id);

  React.useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const paramA = params.get("a");
    const paramB = params.get("b");

    fetch("/api/scenarios", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active) return;
        if (json?.ok && Array.isArray(json.data)) {
          setSaved(json.data);
          if (paramA) setSelectedA(paramA);
          else if (!paramB && json.data.length >= 2) setSelectedA(json.data[0].id);

          if (paramB) setSelectedB(paramB);
          else if (!paramA && json.data.length >= 2) setSelectedB(json.data[1].id);
        } else {
          if (paramA) setSelectedA(paramA);
          if (paramB) setSelectedB(paramB);
        }
      })
      .catch(() => {
        if (!active) return;
        if (paramA) setSelectedA(paramA);
        if (paramB) setSelectedB(paramB);
      });

    return () => {
      active = false;
    };
  }, []);

  const allItems = React.useMemo(() => {
    const savedItems = saved.map((s) => ({
      id: s.id,
      label: `[Saved] ${s.scenarioName}`,
      result: s.results,
    }));
    return [...savedItems, ...TEMPLATE_OPTIONS];
  }, [saved]);

  const itemA = allItems.find((x) => x.id === selectedA) ?? allItems[0];
  const itemB = allItems.find((x) => x.id === selectedB) ?? allItems[1] ?? allItems[0];

  const comparison = React.useMemo(
    () => buildScenarioComparison(itemA.result, itemB.result),
    [itemA, itemB]
  );

  const handleShareCompare = async () => {
    const url = `${window.location.origin}/compare?a=${encodeURIComponent(
      itemA.id
    )}&b=${encodeURIComponent(itemB.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Comparison URL copied!");
    } catch {
      toast.info(url);
    }
  };

  const formatMetric = (
    value: number | string,
    unit: (typeof comparison.metrics)[number]["unit"]
  ) => {
    if (typeof value === "string") return value;
    switch (unit) {
      case "inr":
        return formatINR(value);
      case "percent":
        return formatPercent(value);
      case "hours":
        return `${value} hr${value === 1 ? "" : "s"}`;
      case "gb":
        return `${value.toLocaleString("en-IN")} GB`;
      case "rps":
        return `${value.toLocaleString("en-IN")} req/s`;
      default:
        return value.toLocaleString("en-IN");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            Compare Scenarios
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Compare any two saved scenarios (or simulated templates) side by side with absolute and percentage differences.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleShareCompare}>
          <Share2 className="h-4 w-4" />
          Share Comparison URL
        </Button>
      </div>

      {/* Selector Card */}
      <Card>
        <CardContent className="p-5 grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="compare-a">Scenario A (Baseline)</Label>
            <select
              id="compare-a"
              className="flex h-10 w-full rounded-lg border border-input bg-card px-3 py-1 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={itemA.id}
              onChange={(e) => setSelectedA(e.target.value)}
            >
              {allItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="compare-b">Scenario B (Comparison)</Label>
            <select
              id="compare-b"
              className="flex h-10 w-full rounded-lg border border-input bg-card px-3 py-1 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={itemB.id}
              onChange={(e) => setSelectedB(e.target.value)}
            >
              {allItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Side-by-Side Cost Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitCompare className="h-4 w-4 text-primary" />
            Monthly Cost Across All 5 Hosting Options
          </CardTitle>
          <CardDescription>
            Comparing <strong>{itemA.result.workload.scenarioName}</strong> vs.{" "}
            <strong>{itemB.result.workload.scenarioName}</strong>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ScenarioCompareChart
            data={comparison.costOptionsComparison.map((r) => ({
              name: r.name.replace("On-Demand ", "OD ").replace("Reserved ", "Res. "),
              costA: r.costA,
              costB: r.costB,
            }))}
            labelA={itemA.result.workload.scenarioName}
            labelB={itemB.result.workload.scenarioName}
          />
        </CardContent>
      </Card>

      {/* Full Metrics Comparison Table */}
      <Card>
        <CardHeader>
          <CardTitle>Detailed Side-by-Side Metrics</CardTitle>
          <CardDescription>
            Differences are computed as Scenario B minus Scenario A.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="py-2.5 pr-4">Metric</th>
                  <th className="py-2.5 px-3 text-right">
                    {itemA.result.workload.scenarioName}
                  </th>
                  <th className="py-2.5 px-3 text-right">
                    {itemB.result.workload.scenarioName}
                  </th>
                  <th className="py-2.5 px-3 text-right">Diff (Abs)</th>
                  <th className="py-2.5 pl-3 text-right">Diff (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {comparison.metrics.map((row) => (
                  <tr key={row.key}>
                    <td className="py-3 pr-4 font-medium">{row.label}</td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {row.unit === "text" ? (
                        <Badge variant="outline">{row.valueA}</Badge>
                      ) : (
                        formatMetric(row.valueA, row.unit)
                      )}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {row.unit === "text" ? (
                        <Badge variant="indigo">{row.valueB}</Badge>
                      ) : (
                        formatMetric(row.valueB, row.unit)
                      )}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-xs text-muted-foreground">
                      {row.diffAbs === null
                        ? "—"
                        : `${row.diffAbs > 0 ? "+" : ""}${formatMetric(
                            row.diffAbs,
                            row.unit
                          )}`}
                    </td>
                    <td className="py-3 pl-3 text-right tabular-nums text-xs">
                      {row.diffPct === null ? (
                        "—"
                      ) : (
                        <span
                          className={
                            row.diffPct > 0
                              ? "text-amber-700 dark:text-amber-400"
                              : row.diffPct < 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-muted-foreground"
                          }
                        >
                          {row.diffPct > 0 ? "+" : ""}
                          {row.diffPct}%
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
