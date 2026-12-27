"use client";

import * as React from "react";
import { runFullEstimate } from "@/features/cost-estimation/full-estimate";
import { workloadInputSchema } from "@/features/workload/schemas";
import { DEFAULT_WORKLOAD } from "@/features/workload/templates";
import type { FullEstimateResult, WorkloadInput } from "@/types/cloud.types";

const STORAGE_KEY = "cloudwise.active-workload.v1";

interface WorkloadContextValue {
  workload: WorkloadInput;
  estimate: FullEstimateResult;
  setWorkload: (next: WorkloadInput) => void;
  updateWorkload: (patch: Partial<WorkloadInput>) => void;
  resetWorkload: () => void;
  breakEvenMonths: number;
  setBreakEvenMonths: (months: number) => void;
}

const WorkloadContext = React.createContext<WorkloadContextValue | null>(null);

export function WorkloadProvider({ children }: { children: React.ReactNode }) {
  const [workload, setWorkloadState] = React.useState<WorkloadInput>(DEFAULT_WORKLOAD);
  const [breakEvenMonths, setBreakEvenMonths] = React.useState<number>(36);

  // Restore draft workload from browser sessionStorage asynchronously after mount
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.sessionStorage.getItem(STORAGE_KEY);
        if (!saved) return;
        const parsed = JSON.parse(saved);
        const check = workloadInputSchema.safeParse(parsed);
        if (check.success) {
          setWorkloadState(check.data);
        }
      } catch {
        // Ignore malformed session drafts
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const setWorkload = React.useCallback((next: WorkloadInput) => {
    setWorkloadState(next);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  }, []);

  const updateWorkload = React.useCallback(
    (patch: Partial<WorkloadInput>) => {
      setWorkloadState((prev) => {
        const merged = { ...prev, ...patch };
        try {
          window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // Ignore storage quota issues
        }
        return merged;
      });
    },
    []
  );

  const resetWorkload = React.useCallback(() => {
    setWorkload(DEFAULT_WORKLOAD);
    setBreakEvenMonths(36);
  }, [setWorkload]);

  const estimate = React.useMemo(
    () => runFullEstimate(workload, { breakEvenMonths }),
    [workload, breakEvenMonths]
  );

  const value = React.useMemo(
    () => ({
      workload,
      estimate,
      setWorkload,
      updateWorkload,
      resetWorkload,
      breakEvenMonths,
      setBreakEvenMonths,
    }),
    [workload, estimate, setWorkload, updateWorkload, resetWorkload, breakEvenMonths]
  );

  return (
    <WorkloadContext.Provider value={value}>{children}</WorkloadContext.Provider>
  );
}

export function useWorkload() {
  const ctx = React.useContext(WorkloadContext);
  if (!ctx) {
    throw new Error("useWorkload must be used within WorkloadProvider");
  }
  return ctx;
}
