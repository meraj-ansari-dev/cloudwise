"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "@tanstack/react-form";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkload } from "@/components/shared/workload-context";
import { TermTooltip } from "@/components/shared/term-tooltip";
import { TrafficAreaChart } from "@/components/charts/cloud-charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  APPLICATION_TYPES,
  workloadInputSchema,
} from "@/features/workload/schemas";
import {
  TRAFFIC_TEMPLATES,
  getTemplateByType,
} from "@/features/workload/templates";
import { exportScenarioPdf } from "@/features/reports/pdf-export";
import { CLOUD_CONFIG, VM_SIZE_ORDER } from "@/config/cloud.config";
import { formatHour12, formatHourLabel, formatINR } from "@/lib/utils";
import type { ApplicationType, WorkloadInput } from "@/types/cloud.types";

export default function EstimatorPage() {
  const router = useRouter();
  const { workload, estimate, setWorkload, resetWorkload } = useWorkload();
  const [formErrors, setFormErrors] = React.useState<string[]>([]);
  const [isCalculatingApi, setIsCalculatingApi] = React.useState(false);

  // Save dialog state
  const [saveOpen, setSaveOpen] = React.useState(false);
  const [ownerPin, setOwnerPin] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);

  // Optional AI assistant state
  const [aiPrompt, setAiPrompt] = React.useState("");
  const [aiLoading, setAiLoading] = React.useState(false);
  const [aiPreview, setAiPreview] = React.useState<{
    workload: Partial<WorkloadInput>;
    estimatedFields: string[];
    explanation: string;
  } | null>(null);
  const [aiError, setAiError] = React.useState<string | null>(null);

  const form = useForm({
    defaultValues: workload,
    onSubmit: async ({ value }) => {
      const check = workloadInputSchema.safeParse(value);
      if (!check.success) {
        const msgs = check.error.issues.map(
          (i) => `${i.path.join(".") || "field"}: ${i.message}`
        );
        setFormErrors(msgs);
        toast.error("Please fix validation errors before estimating.");
        return;
      }

      setFormErrors([]);
      setIsCalculatingApi(true);
      try {
        const res = await fetch("/api/estimate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(check.data),
        });
        const json = await res.json();
        if (!res.ok || !json.ok) {
          toast.error(json?.error?.message ?? "Estimate request failed.");
          return;
        }
        setWorkload(check.data);
        toast.success("Workload validated & estimated via API.");
      } catch {
        // Calculations still work locally even offline
        setWorkload(check.data);
        toast.success("Workload updated locally.");
      } finally {
        setIsCalculatingApi(false);
      }
    },
  });

  // Sync context changes when resetting or applying template
  const applyTemplate = (appType: ApplicationType) => {
    const tpl = getTemplateByType(appType);
    const next: WorkloadInput = {
      scenarioName: `${tpl.applicationType} Scenario`,
      ...tpl.defaults,
      hourlyTraffic: [...tpl.defaults.hourlyTraffic],
    };
    form.reset(next);
    setWorkload(next);
    setFormErrors([]);
    toast.success(`Loaded "${tpl.applicationType}" simulated template.`);
  };

  const handleSaveScenario = async () => {
    const current = form.state.values;
    const check = workloadInputSchema.safeParse(current);
    if (!check.success) {
      setFormErrors(
        check.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`)
      );
      setSaveOpen(false);
      toast.error("Fix form validation errors before saving.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workload: check.data,
          isPublic: true,
          ...(ownerPin.trim().length >= 4 ? { ownerPin: ownerPin.trim() } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json?.error?.message ?? "Unable to save scenario.");
        return;
      }
      setWorkload(check.data);
      setSaveOpen(false);
      setOwnerPin("");
      toast.success("Scenario saved to Neon PostgreSQL!");
      router.push(`/scenario/${json.data.id}`);
    } catch {
      toast.error("Network error while saving scenario.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleAiParse = async () => {
    if (aiPrompt.trim().length < 10) {
      setAiError("Enter at least 10 characters describing your application.");
      return;
    }
    setAiLoading(true);
    setAiError(null);
    setAiPreview(null);
    try {
      const res = await fetch("/api/ai/parse-workload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: aiPrompt }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setAiError(
          json?.error?.message ??
            "AI assistant is optional and currently unavailable. Use manual fields below."
        );
        return;
      }
      setAiPreview(json.data);
    } catch {
      setAiError("Could not reach AI assistant. Use the manual form below.");
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiPreview = () => {
    if (!aiPreview) return;
    const merged: WorkloadInput = {
      ...form.state.values,
      ...aiPreview.workload,
      hourlyTraffic:
        Array.isArray(aiPreview.workload.hourlyTraffic) &&
        aiPreview.workload.hourlyTraffic.length === 24
          ? aiPreview.workload.hourlyTraffic.map((n) => Math.max(0, Number(n) || 0))
          : form.state.values.hourlyTraffic,
    };
    const check = workloadInputSchema.safeParse(merged);
    if (!check.success) {
      toast.error("AI values still need manual adjustment before applying.");
      return;
    }
    form.reset(check.data);
    setWorkload(check.data);
    setAiPreview(null);
    toast.success("AI-suggested fields applied — review before saving.");
  };

  const handleReset = () => {
    resetWorkload();
    const fresh = getTemplateByType("College ERP");
    const next: WorkloadInput = {
      scenarioName: "ABES College ERP — Baseline",
      ...fresh.defaults,
      hourlyTraffic: [...fresh.defaults.hourlyTraffic],
    };
    form.reset(next);
    setFormErrors([]);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            Workload Estimator
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure your application profile, resource needs, and 24-hour RPS traffic. Changes recalculate instantly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              exportScenarioPdf(estimate);
              toast.success("PDF report downloaded.");
            }}
          >
            <Download className="h-3.5 w-3.5" />
            PDF
          </Button>
          <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
            <DialogTrigger asChild>
              <Button variant="secondary" size="sm">
                <Save className="h-3.5 w-3.5" />
                Save Scenario
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Save &amp; Share Scenario</DialogTitle>
                <DialogDescription>
                  Persist this workload and full calculation results to Neon PostgreSQL to generate a shareable read-only link.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-2">
                <div className="rounded-lg bg-muted p-3 text-xs space-y-1">
                  <p>
                    <strong>Name:</strong> {form.state.values.scenarioName}
                  </p>
                  <p>
                    <strong>Recommended:</strong> {estimate.recommendation.serviceModel} (
                    {estimate.recommendation.deploymentModel})
                  </p>
                  <p>
                    <strong>Estimated Cost:</strong>{" "}
                    {formatINR(estimate.recommendation.estimatedMonthlyCostInr)}/mo
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="owner-pin">
                    Optional Owner PIN (protects against deletion)
                  </Label>
                  <Input
                    id="owner-pin"
                    type="password"
                    placeholder="4–32 characters (leave blank for read-only)"
                    value={ownerPin}
                    onChange={(e) => setOwnerPin(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Stored as a SHA-256 hash only. Scenarios saved without a PIN cannot be deleted anonymously.
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSaveOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSaveScenario} disabled={isSaving}>
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save to Database
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Optional AI Assistant */}
      <Card className="border-dashed border-indigo-300 dark:border-indigo-900">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Wand2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Optional AI Workload Assistant
            </CardTitle>
            <Badge variant="secondary">Optional · Free Tier</Badge>
          </div>
          <CardDescription>
            Describe your workload in plain English to pre-fill the manual form. Core CloudWise features work completely without an AI key.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Textarea
              placeholder='e.g. "An online college ERP system for 2,000 students with maximum traffic between 9 AM and 5 PM, 100 GB storage and 200 GB monthly outbound traffic. Sensitive student data must remain on campus."'
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              className="min-h-[68px]"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={handleAiParse}
              disabled={aiLoading}
              className="sm:self-end shrink-0"
            >
              {aiLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Parse Workload
            </Button>
          </div>

          {aiError && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{aiError}</span>
            </div>
          )}

          {aiPreview && (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3 text-xs space-y-2 dark:border-indigo-900 dark:bg-indigo-950/30">
              <p className="font-semibold text-foreground">Review Suggested Values</p>
              <p className="text-muted-foreground">{aiPreview.explanation}</p>
              {aiPreview.estimatedFields.length > 0 && (
                <p className="text-amber-700 dark:text-amber-300">
                  <strong>Estimated (verify manually):</strong>{" "}
                  {aiPreview.estimatedFields.join(", ")}
                </p>
              )}
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={applyAiPreview}>
                  Apply to Form
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setAiPreview(null)}
                >
                  Dismiss
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Validation Errors Banner */}
      {formErrors.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200"
        >
          <p className="font-semibold mb-1">Please fix the following errors:</p>
          <ul className="list-disc pl-5 text-xs space-y-0.5">
            {formErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void form.handleSubmit();
        }}
        className="space-y-6"
      >
        <div className="grid gap-6 lg:grid-cols-2">
          {/* General Info */}
          <Card>
            <CardHeader>
              <CardTitle>1. General Information</CardTitle>
              <CardDescription>
                Identify your workload and pick a simulated template to start fast.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form.Field name="scenarioName">
                {(field) => (
                  <div className="space-y-1.5">
                    <Label htmlFor={field.name}>Scenario Name</Label>
                    <Input
                      id={field.name}
                      value={field.state.value}
                      onChange={(e) => {
                        field.handleChange(e.target.value);
                        setWorkload({ ...form.state.values, scenarioName: e.target.value });
                      }}
                      placeholder="e.g., Campus ERP Q3 Peak"
                      required
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="applicationName">
                {(field) => (
                  <div className="space-y-1.5">
                    <Label htmlFor={field.name}>Application Name</Label>
                    <Input
                      id={field.name}
                      value={field.state.value}
                      onChange={(e) => {
                        field.handleChange(e.target.value);
                        setWorkload({ ...form.state.values, applicationName: e.target.value });
                      }}
                      placeholder="e.g., ABES Campus ERP"
                      required
                    />
                  </div>
                )}
              </form.Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <form.Field name="applicationType">
                  {(field) => (
                    <div className="space-y-1.5">
                      <Label htmlFor={field.name}>Application Type</Label>
                      <select
                        id={field.name}
                        className="flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        value={field.state.value}
                        onChange={(e) => {
                          const val = e.target.value as ApplicationType;
                          field.handleChange(val);
                          setWorkload({ ...form.state.values, applicationType: val });
                        }}
                      >
                        {APPLICATION_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </form.Field>

                <form.Field name="users">
                  {(field) => (
                    <div className="space-y-1.5">
                      <Label htmlFor={field.name}>Number of Users</Label>
                      <Input
                        id={field.name}
                        type="number"
                        min={1}
                        step={1}
                        value={field.state.value}
                        onChange={(e) => {
                          const n = Math.max(1, Number(e.target.value) || 1);
                          field.handleChange(n);
                          setWorkload({ ...form.state.values, users: n });
                        }}
                        required
                      />
                    </div>
                  )}
                </form.Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <form.Field name="storageGb">
                  {(field) => (
                    <div className="space-y-1.5">
                      <Label htmlFor={field.name}>
                        Storage (GB){" "}
                        <span className="text-xs text-muted-foreground">
                          ₹{CLOUD_CONFIG.pricing.storagePerGbMonthInr}/GB/mo
                        </span>
                      </Label>
                      <Input
                        id={field.name}
                        type="number"
                        min={0}
                        step={1}
                        value={field.state.value}
                        onChange={(e) => {
                          const n = Math.max(0, Number(e.target.value) || 0);
                          field.handleChange(n);
                          setWorkload({ ...form.state.values, storageGb: n });
                        }}
                        required
                      />
                    </div>
                  )}
                </form.Field>

                <form.Field name="dataTransferGb">
                  {(field) => (
                    <div className="space-y-1.5">
                      <Label htmlFor={field.name}>
                        Outbound Transfer (GB/mo){" "}
                        <span className="text-xs text-muted-foreground">
                          ₹{CLOUD_CONFIG.pricing.dataTransferOutPerGbInr}/GB
                        </span>
                      </Label>
                      <Input
                        id={field.name}
                        type="number"
                        min={0}
                        step={1}
                        value={field.state.value}
                        onChange={(e) => {
                          const n = Math.max(0, Number(e.target.value) || 0);
                          field.handleChange(n);
                          setWorkload({ ...form.state.values, dataTransferGb: n });
                        }}
                        required
                      />
                    </div>
                  )}
                </form.Field>
              </div>
            </CardContent>
          </Card>

          {/* Requirements & Policy Switches */}
          <Card>
            <CardHeader>
              <CardTitle>2. Control &amp; Compliance Requirements</CardTitle>
              <CardDescription>
                These inputs directly govern the deterministic service and deployment recommendations.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {(
                [
                  {
                    name: "requiresOsControl",
                    label: "Requires OS-level control",
                    desc: "Custom kernel modules, OS packages, or root access (forces IaaS).",
                    tooltip: "IaaS",
                  },
                  {
                    name: "dataMustStayOnCampus",
                    label: "Sensitive data must remain on campus",
                    desc: "Prevents pure SaaS and restricts public cloud data storage.",
                    tooltip: "Private Cloud",
                  },
                  {
                    name: "cloudProcessingPermitted",
                    label: "Cloud processing permitted (optional)",
                    desc: "Only relevant when data stays on campus — enables Hybrid Cloud.",
                    tooltip: "Hybrid Cloud",
                  },
                  {
                    name: "suitableForSaas",
                    label: "Suitable for ready-made SaaS (optional)",
                    desc: "Turnkey software meets business requirements without custom backend.",
                    tooltip: "SaaS",
                  },
                  {
                    name: "sharedAcrossInstitutions",
                    label: "Shared across institutions (optional)",
                    desc: "Enables Community Cloud when compatible with data restrictions.",
                    tooltip: "Community Cloud",
                  },
                ] as const
              ).map((item) => (
                <form.Field key={item.name} name={item.name}>
                  {(field) => (
                    <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-3">
                      <div className="space-y-0.5">
                        <Label
                          htmlFor={item.name}
                          className="flex items-center gap-1.5 cursor-pointer"
                        >
                          {item.label}
                          <TermTooltip term={item.tooltip} />
                        </Label>
                        <p className="text-xs text-muted-foreground">{item.desc}</p>
                      </div>
                      <Switch
                        id={item.name}
                        checked={Boolean(field.state.value)}
                        onCheckedChange={(checked) => {
                          field.handleChange(checked);
                          setWorkload({
                            ...form.state.values,
                            [item.name]: checked,
                          });
                        }}
                      />
                    </div>
                  )}
                </form.Field>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Traffic Templates */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>3. Traffic Profile Templates (Simulated)</CardTitle>
                <CardDescription>
                  Click any template to load an editable 24-hour request-per-second profile.
                </CardDescription>
              </div>
              <Badge variant="indigo">Simulated Patterns</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap gap-2">
              {TRAFFIC_TEMPLATES.map((tpl) => {
                const active = form.state.values.applicationType === tpl.applicationType;
                return (
                  <Button
                    key={tpl.id}
                    type="button"
                    size="sm"
                    variant={active ? "default" : "outline"}
                    onClick={() => applyTemplate(tpl.applicationType)}
                    title={tpl.description}
                  >
                    {tpl.applicationType}
                  </Button>
                );
              })}
            </div>

            {/* Traffic Stats */}
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">Average Traffic</p>
                <p className="text-lg font-bold">
                  {estimate.costEstimation.trafficSummary.averageRps}{" "}
                  <span className="text-xs font-normal text-muted-foreground">req/s</span>
                </p>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">Peak Traffic</p>
                <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400">
                  {estimate.costEstimation.trafficSummary.peakRps}{" "}
                  <span className="text-xs font-normal text-muted-foreground">req/s</span>
                </p>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">Peak Hour</p>
                <p className="text-lg font-bold">
                  {formatHour12(estimate.costEstimation.trafficSummary.peakHour)}
                </p>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">Minimum Traffic</p>
                <p className="text-lg font-bold">
                  {estimate.costEstimation.trafficSummary.minRps}{" "}
                  <span className="text-xs font-normal text-muted-foreground">req/s</span>
                </p>
              </div>
            </div>

            {/* Interactive Chart */}
            <TrafficAreaChart
              hourlyTraffic={workload.hourlyTraffic}
              peakHour={estimate.costEstimation.trafficSummary.peakHour}
              height={250}
            />

            {/* Editable 24-hour Grid */}
            <div>
              <Label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">
                Editable 24-Hour Requests Per Second (Hour 00 to 23)
              </Label>
              <form.Field name="hourlyTraffic">
                {(field) => (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-12">
                    {field.state.value.map((rps, hour) => {
                      const isPeak =
                        hour === estimate.costEstimation.trafficSummary.peakHour;
                      return (
                        <div
                          key={hour}
                          className={`rounded-lg border p-2 ${
                            isPeak
                              ? "border-indigo-400 bg-indigo-50/50 dark:border-indigo-700 dark:bg-indigo-950/30"
                              : "border-border bg-card"
                          }`}
                        >
                          <label
                            htmlFor={`rps-${hour}`}
                            className="block font-mono text-[10px] text-muted-foreground mb-1"
                          >
                            {formatHourLabel(hour)}
                          </label>
                          <input
                            id={`rps-${hour}`}
                            type="number"
                            min={0}
                            step={1}
                            value={rps}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value) || 0);
                              const nextArr = [...field.state.value];
                              nextArr[hour] = val;
                              field.handleChange(nextArr);
                              setWorkload({
                                ...form.state.values,
                                hourlyTraffic: nextArr,
                              });
                            }}
                            className="w-full rounded border border-input bg-background px-1.5 py-1 font-mono text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </form.Field>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <div className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>
                  Live Recommendation:{" "}
                  <strong>
                    {estimate.recommendation.serviceModel} ·{" "}
                    {estimate.recommendation.deploymentModel}
                  </strong>{" "}
                  ({formatINR(estimate.recommendation.estimatedMonthlyCostInr)}/mo)
                </span>
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={isCalculatingApi}>
                  {isCalculatingApi && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Validate via API
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/dashboard">
                    View Dashboard <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </form>

      {/* IaaS VM Size Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>IaaS VM Size Comparison (On-Demand vs. Reserved)</CardTitle>
          <CardDescription>
            All three ABES Cloud VM sizes evaluated at 70% target utilization headroom.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            {VM_SIZE_ORDER.map((vmKey) => {
              const vm = estimate.costEstimation.vmBreakdown[vmKey];
              const isBestOd =
                estimate.costEstimation.cheapestVmSizeOnDemand === vmKey;
              const isBestRes =
                estimate.costEstimation.cheapestVmSizeReserved === vmKey;
              return (
                <div
                  key={vmKey}
                  className={`rounded-xl border p-4 space-y-3 ${
                    isBestOd || isBestRes
                      ? "border-primary/40 bg-primary/[0.02]"
                      : "border-border"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{vm.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {vm.vCpu} vCPU · {vm.ramGb} GB RAM · {vm.capacityRps} req/s
                        (eff. {vm.effectiveCapacityRps} req/s)
                      </p>
                    </div>
                    <Badge variant="outline">₹{vm.hourlyPriceInr}/hr</Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-muted/60 p-2.5">
                      <p className="text-muted-foreground">On-Demand Compute</p>
                      <p className="mt-0.5 text-sm font-bold">
                        {formatINR(vm.onDemandMonthlyComputeInr)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {vm.totalDailyInstanceHours} inst-hrs/day
                      </p>
                    </div>
                    <div className="rounded-lg bg-muted/60 p-2.5">
                      <p className="text-muted-foreground">Reserved (40% off)</p>
                      <p className="mt-0.5 text-sm font-bold">
                        {formatINR(vm.reservedMonthlyComputeInr)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Peak {vm.peakInstances} × 720 hrs
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {isBestOd && <Badge variant="default">Cheapest On-Demand</Badge>}
                    {isBestRes && <Badge variant="indigo">Cheapest Reserved</Badge>}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
