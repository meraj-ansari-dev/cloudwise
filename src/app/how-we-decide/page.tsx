"use client";

import * as React from "react";
import { BookOpen, CheckCircle2, Layers, ShieldAlert } from "lucide-react";
import { useWorkload } from "@/components/shared/workload-context";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DECISION_RULES } from "@/features/recommendation/engine";

export default function HowWeDecidePage() {
  const { workload, estimate } = useWorkload();
  const { recommendation } = estimate;
  const triggeredIds = new Set(recommendation.triggeredRules.map((r) => r.id));

  const groups: Array<{
    category: "service" | "deployment" | "sizing";
    title: string;
    description: string;
  }> = [
    {
      category: "service",
      title: "Service Model Rules (Evaluated Top to Bottom)",
      description:
        "Selects IaaS, PaaS, or SaaS without using AI — first matching priority wins.",
    },
    {
      category: "deployment",
      title: "Deployment Model Rules (Evaluated Top to Bottom)",
      description:
        "Selects Public, Private, Hybrid, or Community Cloud respecting stated data residency.",
    },
    {
      category: "sizing",
      title: "Instance & Server Sizing Rule",
      description:
        "Determines the most cost-effective VM size or server count after compliance filtering.",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
          How We Decide
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          CloudWise uses a deterministic, explainable rule engine. Highlighted badges show exactly which rules fired for{" "}
          <strong>{workload.scenarioName}</strong>.
        </p>
      </div>

      {/* Live Trigger Summary */}
      <Card className="border-primary/30 bg-primary/[0.02]">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4 text-primary" />
            Active Workload Outcome
          </CardTitle>
          <CardDescription>
            Current inputs: OS Control={workload.requiresOsControl ? "Yes" : "No"}, On-Campus Data=
            {workload.dataMustStayOnCampus ? "Yes" : "No"}, Cloud Processing=
            {workload.cloudProcessingPermitted ? "Yes" : "No"}, SaaS Fit=
            {workload.suitableForSaas ? "Yes" : "No"}, Shared Institutions=
            {workload.sharedAcrossInstitutions ? "Yes" : "No"}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Badge variant="default">Service: {recommendation.serviceModel}</Badge>
          <Badge variant="indigo">Deployment: {recommendation.deploymentModel}</Badge>
          {recommendation.triggeredRules.map((r) => (
            <Badge key={r.id} variant="success">
              Triggered {r.id}: {r.outcome}
            </Badge>
          ))}
        </CardContent>
      </Card>

      {/* Rule Catalog */}
      {groups.map((grp) => (
        <Card key={grp.category}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="h-4 w-4 text-primary" />
              {grp.title}
            </CardTitle>
            <CardDescription>{grp.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {DECISION_RULES.filter((r) => r.category === grp.category).map((rule) => {
              const matched = triggeredIds.has(rule.id);
              const triggeredDetail = recommendation.triggeredRules.find(
                (t) => t.id === rule.id
              );
              return (
                <div
                  key={rule.id}
                  className={`rounded-xl border p-4 transition-colors ${
                    matched
                      ? "border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/30"
                      : "border-border bg-card"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">
                        {rule.id}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Priority {rule.priority}
                      </span>
                      <h3 className="font-semibold text-sm">{rule.title}</h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline">{rule.outcome}</Badge>
                      {matched && (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3 w-3" />
                          Triggered
                        </Badge>
                      )}
                    </div>
                  </div>
                  <p className="font-mono text-[11px] text-muted-foreground mb-1.5">
                    IF {rule.condition} → {rule.outcome}
                  </p>
                  <p className="text-xs text-foreground/85">{rule.rationale}</p>
                  {triggeredDetail && (
                    <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-300">
                      <strong>Matched inputs:</strong>{" "}
                      {triggeredDetail.matchedInputs.join(" · ")}
                    </p>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      ))}

      {/* Alternatives Matrix */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Alternatives Evaluated for Active Workload
          </CardTitle>
          <CardDescription>
            CloudWise never recommends SaaS or Public Cloud when it conflicts with your stated compliance or control needs.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          {recommendation.alternatives.map((alt) => (
            <div key={alt.model} className="rounded-xl border border-border p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-sm">{alt.model}</span>
                  <span className="ml-2 uppercase tracking-wider text-[10px] text-muted-foreground">
                    {alt.category}
                  </span>
                </div>
                <Badge variant={alt.compatible ? "success" : "destructive"}>
                  {alt.compatible ? "Compatible" : "Blocked"}
                </Badge>
              </div>
              <p className="text-muted-foreground">{alt.reason}</p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <p className="font-semibold text-emerald-700 dark:text-emerald-400 mb-0.5">
                    Pros
                  </p>
                  <ul className="list-disc pl-3.5 space-y-0.5 text-muted-foreground">
                    {alt.pros.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-amber-700 dark:text-amber-400 mb-0.5">
                    Cons
                  </p>
                  <ul className="list-disc pl-3.5 space-y-0.5 text-muted-foreground">
                    {alt.cons.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
