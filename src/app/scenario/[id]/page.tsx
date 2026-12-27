"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkload } from "@/components/shared/workload-context";
import {
  CostComparisonBarChart,
  ElasticityLineChart,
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
import { Skeleton } from "@/components/ui/skeleton";
import { exportScenarioPdf } from "@/features/reports/pdf-export";
import { formatDateTime, formatINR } from "@/lib/utils";
import type { ScenarioRecord } from "@/types/cloud.types";

export default function SharedScenarioPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { setWorkload } = useWorkload();
  const [scenario, setScenario] = React.useState<ScenarioRecord | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [duplicating, setDuplicating] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/scenarios/${params.id}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!active) return;
        if (!res.ok || !json.ok) {
          setError(json?.error?.message ?? "Scenario not found.");
          return;
        }
        setScenario(json.data);
      } catch {
        if (active) setError("Could not load scenario.");
      } finally {
        if (active) setLoading(false);
      }
    }
    if (params.id) void load();
    return () => {
      active = false;
    };
  }, [params.id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !scenario) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Scenario Unavailable</CardTitle>
          <CardDescription>{error ?? "Scenario could not be found."}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" size="sm" asChild>
            <Link href="/scenarios">
              <ArrowLeft className="h-4 w-4" />
              Back to Saved Scenarios
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const res = scenario.results;

  const handleCopyUrl = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Share link copied to clipboard!");
    } catch {
      toast.info(url);
    }
  };

  const handleOpenInEstimator = () => {
    setWorkload(res.workload);
    toast.success("Loaded scenario into your active Estimator draft.");
    router.push("/estimator");
  };

  const handleDuplicate = async () => {
    setDuplicating(true);
    try {
      const r = await fetch(`/api/scenarios/${scenario.id}/duplicate`, {
        method: "POST",
      });
      const json = await r.json();
      if (!r.ok || !json.ok) {
        toast.error(json?.error?.message ?? "Failed to duplicate.");
        return;
      }
      toast.success("Duplicated scenario!");
      router.push(`/scenario/${json.data.id}`);
    } finally {
      setDuplicating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <Badge variant="indigo">{scenario.applicationType}</Badge>
            <Badge variant="secondary">Read-Only Share Link</Badge>
            <Badge variant="outline">Config v{scenario.configVersion}</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            {scenario.scenarioName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {scenario.applicationName} · Saved {formatDateTime(scenario.createdAt)} ·{" "}
            {scenario.users.toLocaleString("en-IN")} users
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleCopyUrl}>
            <Share2 className="h-3.5 w-3.5" />
            Copy Link
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportScenarioPdf(res)}
          >
            <Download className="h-3.5 w-3.5" />
            Export PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDuplicate}
            disabled={duplicating}
          >
            {duplicating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            Duplicate
          </Button>
          <Button size="sm" onClick={handleOpenInEstimator}>
            <Calculator className="h-3.5 w-3.5" />
            Edit Copy in Estimator
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Service Model</CardDescription>
            <CardTitle className="text-2xl text-primary">
              {res.recommendation.serviceModel}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {res.recommendation.deploymentModel}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Monthly Estimate</CardDescription>
            <CardTitle className="text-2xl">
              {formatINR(res.recommendation.estimatedMonthlyCostInr)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {formatINR(res.recommendation.estimatedMonthlyCostInr * 12)}/yr
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Optimal Hybrid Compute</CardDescription>
            <CardTitle className="text-2xl">
              {formatINR(res.hybridOptimization.optimalMixedMonthlyComputeInr)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {res.hybridOptimization.optimalReservedInstances}R + up to{" "}
            {res.hybridOptimization.peakOnDemandInstances}OD
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>SLA Breach Hours</CardDescription>
            <CardTitle className="text-2xl">
              {res.elasticity.slaBreachHours.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Target: {res.elasticity.targetLabel}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Reasoning</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {res.recommendation.reasons.map((reason, i) => (
            <div key={i} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <p>{reason}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Monthly Cost Comparison</CardTitle>
          </CardHeader>
          <CardContent>
            <CostComparisonBarChart
              options={res.costEstimation.options}
              recommendedKey={res.recommendation.recommendedHostingKey}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>24-Hour Traffic Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <TrafficAreaChart
              hourlyTraffic={res.workload.hourlyTraffic}
              peakHour={res.costEstimation.trafficSummary.peakHour}
              height={290}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Elasticity Simulation ({res.elasticity.targetLabel})</CardTitle>
        </CardHeader>
        <CardContent>
          <ElasticityLineChart simulation={res.elasticity} height={290} />
        </CardContent>
      </Card>
    </div>
  );
}
