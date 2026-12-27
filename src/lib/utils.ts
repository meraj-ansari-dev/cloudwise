import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { CLOUD_CONFIG } from "@/config/cloud.config";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(CLOUD_CONFIG.currency.locale, {
    style: "currency",
    currency: CLOUD_CONFIG.currency.code,
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe);
}

export function formatCompactINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? "-" : "";
  if (abs >= 1_00_00_000) {
    return `${sign}₹${(abs / 1_00_00_000).toFixed(2)} Cr`;
  }
  if (abs >= 1_00_000) {
    return `${sign}₹${(abs / 1_00_000).toFixed(2)} L`;
  }
  if (abs >= 1_000) {
    return `${sign}₹${(abs / 1_000).toFixed(1)}k`;
  }
  return formatINR(safe);
}

export function formatNumber(value: number, maxDecimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat(CLOUD_CONFIG.currency.locale, {
    maximumFractionDigits: maxDecimals,
  }).format(safe);
}

export function formatPercent(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(decimals)}%`;
}

export function formatHourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  return `${h.toString().padStart(2, "0")}:00`;
}

export function formatHour12(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return "12 AM";
  if (h < 12) return `${h} AM`;
  if (h === 12) return "12 PM";
  return `${h - 12} PM`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}

export function safeRound(value: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export const CLOUD_GLOSSARY: Record<string, string> = {
  IaaS: "Infrastructure as a Service — you rent virtual machines (Small/Medium/Large) and manage the operating system, runtime, and application yourself.",
  PaaS: "Platform as a Service — ABES Cloud manages the OS and runtime so you only deploy code. Scales automatically with a 1-hour delay, up to +1 instance/hour.",
  SaaS: "Software as a Service — ready-made software billed per user/month (₹150/user/month). Storage and transfer are included in the subscription.",
  "Public Cloud":
    "Shared multi-tenant cloud infrastructure accessible over the internet, offering maximum elasticity and zero upfront hardware cost.",
  "Private Cloud":
    "Dedicated single-tenant infrastructure kept strictly on campus for full physical control and strict data residency.",
  "Hybrid Cloud":
    "Sensitive data remains on campus while non-sensitive application processing elastically runs on ABES Cloud.",
  "Community Cloud":
    "Infrastructure shared among institutions (such as colleges or hospitals) that have common compliance and workload requirements.",
  "Target Utilization":
    "Headroom policy set to 70% of each instance's rated capacity so servers are not pushed to 100% saturation during bursts.",
  "SLA Breach":
    "An hour where actual available instances are fewer than required to serve traffic at or below the 70% target utilization threshold.",
  "Reserved Instance":
    "A 720-hour monthly commitment for a VM at a 40% discount off the on-demand hourly price, best for predictable base traffic.",
  "On-Demand Instance":
    "Pay-as-you-go VM billed only for required hours at the full hourly rate, ideal for spiky peak traffic.",
  "Over-Provisioning Waste":
    "Percentage of fixed peak-provisioned instance-hours that sit unused compared to true hourly required instance-hours.",
  "Break-Even Month":
    "The first month when cumulative on-premise spend (upfront hardware + monthly maintenance) becomes lower than cumulative cloud spend.",
  "Amortization":
    "Spreading the ₹2,40,000 one-time server purchase evenly over 36 months (₹6,666.67/month) for fair monthly cost comparison.",
  "Scale-Up Delay":
    "A 1-hour lag between requesting extra capacity and the new instances becoming ready to serve traffic.",
  RPS: "Requests Per Second — the rate of incoming user or API requests handled by the application during a given hour.",
};
