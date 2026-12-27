"use client";

import * as React from "react";
import { Code2, Copy } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";

interface EndpointDoc {
  method: "GET" | "POST" | "DELETE";
  path: string;
  required: boolean;
  summary: string;
  requestExample?: string;
  responseExample: string;
}

const ENDPOINTS: EndpointDoc[] = [
  {
    method: "GET",
    path: "/health",
    required: true,
    summary:
      "Mandatory hackathon health check returning roll number, problem number (2), and deployed Git commit hash from environment variables.",
    responseExample: `{
  "roll_no": "CONFIGURE_STUDENT_ROLL_NUMBER",
  "problem": 2,
  "commit": "a1b2c3d"
}`,
  },
  {
    method: "POST",
    path: "/api/estimate",
    required: true,
    summary:
      "Validates workload JSON with Zod and returns full cost breakdown (5 options + 3 VM sizes), deterministic recommendation, elasticity simulation, hybrid optimization, and break-even analysis.",
    requestExample: `{
  "scenarioName": "Campus ERP Peak",
  "applicationName": "ABES ERP",
  "applicationType": "College ERP",
  "users": 2000,
  "storageGb": 250,
  "dataTransferGb": 400,
  "requiresOsControl": false,
  "dataMustStayOnCampus": true,
  "suitableForSaas": false,
  "sharedAcrossInstitutions": false,
  "cloudProcessingPermitted": true,
  "hourlyTraffic": [10,8,6,5,8,15,35,85,190,310,290,260,210,270,320,280,220,140,95,70,50,35,22,14]
}`,
    responseExample: `{
  "ok": true,
  "data": {
    "configVersion": "2026.1.0",
    "recommendation": {
      "serviceModel": "PaaS",
      "deploymentModel": "Hybrid Cloud",
      "estimatedMonthlyCostInr": 14420
    },
    "costEstimation": { "options": [ ... ] },
    "elasticity": { "slaBreachHours": [ ... ] },
    "hybridOptimization": { "optimalVmSize": "medium", "optimalReservedInstances": 1 },
    "breakEven": { "breakEvenMonth": 24 }
  }
}`,
  },
  {
    method: "GET",
    path: "/api/scenarios?q=&type=",
    required: true,
    summary:
      "Lists public saved scenarios from Neon PostgreSQL with optional search query (q) and application type filter (type).",
    responseExample: `{ "ok": true, "data": [ { "id": "uuid", "scenarioName": "...", "results": { ... } } ] }`,
  },
  {
    method: "POST",
    path: "/api/scenarios",
    required: true,
    summary:
      "Persists a validated workload and server-calculated results to Neon PostgreSQL. Optional ownerPin (4–32 chars) protects against anonymous deletion.",
    requestExample: `{
  "workload": { "...": "same schema as /api/estimate" },
  "isPublic": true,
  "ownerPin": "optional-secret-pin"
}`,
    responseExample: `{ "ok": true, "data": { "id": "550e8400-e29b-41d4-a716-446655440000", "scenarioName": "..." } }`,
  },
  {
    method: "GET",
    path: "/api/scenarios/{id}",
    required: true,
    summary:
      "Returns a single read-only scenario by UUID without exposing private owner PIN hashes.",
    responseExample: `{ "ok": true, "data": { "id": "uuid", "workload": { ... }, "results": { ... } } }`,
  },
  {
    method: "POST",
    path: "/api/scenarios/{id}/duplicate",
    required: true,
    summary: "Clones an existing scenario under a new UUID with fresh calculation results.",
    responseExample: `{ "ok": true, "data": { "id": "new-uuid", "scenarioName": "Original (Copy)" } }`,
  },
  {
    method: "DELETE",
    path: "/api/scenarios/{id}",
    required: false,
    summary:
      "Deletes a protected scenario only when the matching x-owner-pin header is provided. Anonymous deletion of PIN-less scenarios returns 403.",
    responseExample: `{ "ok": true, "data": { "deleted": true, "id": "uuid" } }`,
  },
  {
    method: "POST",
    path: "/api/compare",
    required: true,
    summary:
      "Compares two scenarios by saved UUIDs (scenarioAId, scenarioBId) OR two inline workloads (workloadA, workloadB).",
    requestExample: `{ "scenarioAId": "uuid-a", "scenarioBId": "uuid-b" }`,
    responseExample: `{ "ok": true, "data": { "metrics": [ ... ], "costOptionsComparison": [ ... ] } }`,
  },
  {
    method: "POST",
    path: "/api/simulate",
    required: false,
    summary:
      "Runs standalone 24-hour elasticity simulation for target: small | medium | large | paas.",
    requestExample: `{ "hourlyTraffic": [ ...24 numbers ], "target": "paas", "storageGb": 100, "dataTransferGb": 200 }`,
    responseExample: `{ "ok": true, "data": { "points": [ ... ], "slaBreachHours": [ ... ] } }`,
  },
  {
    method: "POST",
    path: "/api/optimize",
    required: false,
    summary:
      "Evaluates every Reserved + On-Demand combination (0..peak) across all 3 IaaS VM sizes.",
    requestExample: `{ "hourlyTraffic": [ ...24 numbers ], "storageGb": 100, "dataTransferGb": 200 }`,
    responseExample: `{ "ok": true, "data": { "optimalVmSize": "small", "optimalReservedInstances": 2 } }`,
  },
  {
    method: "POST",
    path: "/api/break-even",
    required: false,
    summary:
      "Computes cumulative Cloud vs On-Premise break-even timeline without double-counting hardware amortization.",
    requestExample: `{ "cloudMonthlyCostInr": 14420, "cloudOptionName": "PaaS", "cloudOptionKey": "paas", "hourlyTraffic": [ ...24 numbers ], "months": 36 }`,
    responseExample: `{ "ok": true, "data": { "breakEvenMonth": 24, "neverBreaksEven": false, "timeline": [ ... ] } }`,
  },
  {
    method: "POST",
    path: "/api/ai/parse-workload",
    required: false,
    summary:
      "Optional Hugging Face free-tier natural-language parser. Returns 503 cleanly when HUGGINGFACE_API_KEY is not configured.",
    requestExample: `{ "description": "Online college ERP for 2000 students with 100 GB storage..." }`,
    responseExample: `{ "ok": true, "data": { "workload": { ... }, "estimatedFields": [ ... ], "explanation": "..." } }`,
  },
];

export default function ApiDocsPage() {
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard!");
    } catch {
      toast.error("Could not copy text.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
          API Documentation
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Next.js Route Handlers deployed serverlessly on Vercel. All inputs are validated with Zod and limited to 64 KB payloads.
        </p>
      </div>

      <div className="space-y-4">
        {ENDPOINTS.map((ep) => (
          <Card key={`${ep.method}-${ep.path}`}>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      ep.method === "GET"
                        ? "success"
                        : ep.method === "POST"
                          ? "default"
                          : "destructive"
                    }
                    className="font-mono"
                  >
                    {ep.method}
                  </Badge>
                  <code className="font-mono text-sm font-semibold text-foreground">
                    {ep.path}
                  </code>
                </div>
                <Badge variant={ep.required ? "indigo" : "secondary"}>
                  {ep.required ? "Required" : "Optional / Bonus"}
                </Badge>
              </div>
              <CardDescription className="pt-1">{ep.summary}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              {ep.requestExample && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                      <Code2 className="h-3.5 w-3.5" /> Request Body
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={() => copy(ep.requestExample!)}
                    >
                      <Copy className="h-3 w-3" /> Copy
                    </Button>
                  </div>
                  <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-100 font-mono">
                    {ep.requestExample}
                  </pre>
                </div>
              )}
              <div className={`space-y-1 ${ep.requestExample ? "" : "md:col-span-2"}`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground">
                    Response Example
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[11px]"
                    onClick={() => copy(ep.responseExample)}
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </Button>
                </div>
                <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-100 font-mono">
                  {ep.responseExample}
                </pre>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
