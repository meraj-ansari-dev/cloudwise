"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calculator,
  Copy,
  Database,
  ExternalLink,
  GitCompare,
  Loader2,
  Search,
  Share2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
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
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { APPLICATION_TYPES } from "@/features/workload/schemas";
import { formatDateTime, formatINR } from "@/lib/utils";
import type { ScenarioRecord } from "@/types/cloud.types";

export default function ScenariosPage() {
  const router = useRouter();
  const [scenarios, setScenarios] = React.useState<ScenarioRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [dbError, setDbError] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [selectedForCompare, setSelectedForCompare] = React.useState<string[]>([]);
  const [duplicatingId, setDuplicatingId] = React.useState<string | null>(null);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = React.useState<ScenarioRecord | null>(null);
  const [deletePin, setDeletePin] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);

  const loadScenarios = React.useCallback(async () => {
    setLoading(true);
    setDbError(null);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (typeFilter !== "all") params.set("type", typeFilter);
      const res = await fetch(`/api/scenarios?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setDbError(json?.error?.message ?? "Could not load saved scenarios.");
        setScenarios([]);
        return;
      }
      setScenarios(json.data);
    } catch {
      setDbError("Network error while reaching /api/scenarios.");
      setScenarios([]);
    } finally {
      setLoading(false);
    }
  }, [query, typeFilter]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadScenarios();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadScenarios]);

  const handleDuplicate = async (id: string) => {
    setDuplicatingId(id);
    try {
      const res = await fetch(`/api/scenarios/${id}/duplicate`, { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json?.error?.message ?? "Failed to duplicate scenario.");
        return;
      }
      toast.success("Scenario duplicated.");
      void loadScenarios();
    } catch {
      toast.error("Network error while duplicating scenario.");
    } finally {
      setDuplicatingId(null);
    }
  };

  const handleShare = async (id: string) => {
    const url = `${window.location.origin}/scenario/${id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Shareable read-only link copied!");
    } catch {
      toast.info(url);
    }
  };

  const handleToggleCompare = (id: string) => {
    setSelectedForCompare((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/scenarios/${deleteTarget.id}`, {
        method: "DELETE",
        headers: {
          "x-owner-pin": deletePin.trim(),
        },
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json?.error?.message ?? "Unable to delete scenario.");
        return;
      }
      toast.success("Scenario deleted.");
      setDeleteTarget(null);
      setDeletePin("");
      void loadScenarios();
    } catch {
      toast.error("Network error while deleting scenario.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            Saved Scenarios
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Browse, search, duplicate, share, and compare workload scenarios stored in Neon PostgreSQL.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {selectedForCompare.length === 2 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                router.push(
                  `/compare?a=${selectedForCompare[0]}&b=${selectedForCompare[1]}`
                )
              }
            >
              <GitCompare className="h-4 w-4" />
              Compare Selected (2)
            </Button>
          )}
          <Button size="sm" asChild>
            <Link href="/estimator">
              <Calculator className="h-4 w-4" />
              New Scenario
            </Link>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by scenario name, app name, or type..."
              className="pl-9"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            aria-label="Filter by application type"
            className="flex h-9 rounded-lg border border-input bg-card px-3 py-1 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All application types</option>
            {APPLICATION_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {/* Content */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-8 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : dbError ? (
        <Card className="border-amber-200 dark:border-amber-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Database className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              Database Connection Required for Saved Scenarios
            </CardTitle>
            <CardDescription>{dbError}</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-3">
            <p>
              CloudWise&apos;s calculation engine works completely offline/statelessly without a database. To persist and share scenarios in the cloud, add a free-tier Neon PostgreSQL <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">DATABASE_URL</code> and <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">DIRECT_URL</code> to your environment and run <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">pnpm exec prisma migrate deploy</code>.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href="/compare">Compare Templates Offline</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/estimator">Open Estimator</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : scenarios.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <p className="text-base font-semibold">No saved scenarios found</p>
            <p className="text-sm text-muted-foreground">
              {query || typeFilter !== "all"
                ? "Try clearing your search or application type filter."
                : "Configure a workload in the Estimator and click Save Scenario to persist it here."}
            </p>
            <Button size="sm" asChild>
              <Link href="/estimator">Create First Scenario</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {scenarios.map((sc) => {
            const isSelected = selectedForCompare.includes(sc.id);
            const rec = sc.results?.recommendation;
            return (
              <Card
                key={sc.id}
                className={isSelected ? "border-primary ring-1 ring-primary/30" : undefined}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Badge variant="indigo" className="mb-1.5">
                        {sc.applicationType}
                      </Badge>
                      <CardTitle className="truncate text-base">
                        {sc.scenarioName}
                      </CardTitle>
                      <CardDescription className="truncate">
                        {sc.applicationName}
                      </CardDescription>
                    </div>
                    <Button
                      variant={isSelected ? "default" : "outline"}
                      size="sm"
                      className="shrink-0 text-xs"
                      onClick={() => handleToggleCompare(sc.id)}
                    >
                      {isSelected ? "Selected" : "Compare"}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/60 p-3">
                    <div>
                      <p className="text-muted-foreground">Recommendation</p>
                      <p className="font-semibold text-foreground">
                        {rec?.serviceModel ?? "—"} · {rec?.deploymentModel ?? "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Est. Monthly</p>
                      <p className="font-semibold text-primary">
                        {rec ? formatINR(rec.estimatedMonthlyCostInr) : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Users</p>
                      <p className="font-medium">{sc.users.toLocaleString("en-IN")}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Saved</p>
                      <p className="font-medium">{formatDateTime(sc.createdAt)}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <Button variant="default" size="sm" asChild>
                      <Link href={`/scenario/${sc.id}`}>
                        <ExternalLink className="h-3.5 w-3.5" />
                        View
                      </Link>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleShare(sc.id)}
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Share
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={duplicatingId === sc.id}
                      onClick={() => handleDuplicate(sc.id)}
                    >
                      {duplicatingId === sc.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Duplicate
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 ml-auto text-muted-foreground hover:text-destructive"
                      aria-label={`Delete ${sc.scenarioName}`}
                      onClick={() => setDeleteTarget(sc)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Owner PIN Delete Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Scenario</DialogTitle>
            <DialogDescription>
              To protect shared hackathon scenarios, deletion requires the owner PIN provided when saving{" "}
              <strong>{deleteTarget?.scenarioName}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5 py-2">
            <Label htmlFor="delete-pin">Owner PIN</Label>
            <Input
              id="delete-pin"
              type="password"
              value={deletePin}
              onChange={(e) => setDeletePin(e.target.value)}
              placeholder="Enter owner PIN"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
