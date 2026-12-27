"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompactINR, formatHourLabel, formatINR } from "@/lib/utils";
import type {
  BreakEvenAnalysisResult,
  ElasticitySimulationResult,
  HostingOptionCost,
  HybridCandidatePoint,
} from "@/types/cloud.types";

const CHART_COLORS = {
  blue: "#2563eb",
  indigo: "#4f46e5",
  sky: "#0ea5e9",
  emerald: "#059669",
  amber: "#d97706",
  rose: "#e11d48",
  slate: "#64748b",
  mutedGrid: "#cbd5e1",
};

const tooltipStyle: React.CSSProperties = {
  backgroundColor: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "0.5rem",
  color: "var(--foreground)",
  fontSize: "12px",
  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
};

export function TrafficAreaChart({
  hourlyTraffic,
  peakHour,
  height = 260,
}: {
  hourlyTraffic: number[];
  peakHour: number;
  height?: number;
}) {
  const data = hourlyTraffic.map((rps, hour) => ({
    hourLabel: formatHourLabel(hour),
    rps,
    isPeak: hour === peakHour,
  }));

  return (
    <div style={{ width: "100%", height }} aria-label="24-hour traffic profile chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="cwTrafficFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={CHART_COLORS.blue} stopOpacity={0.28} />
              <stop offset="95%" stopColor={CHART_COLORS.blue} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="hourLabel"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            interval={2}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={44}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value) => [`${Number(value).toLocaleString("en-IN")} req/s`, "Traffic"]}
          />
          <ReferenceLine
            x={formatHourLabel(peakHour)}
            stroke={CHART_COLORS.indigo}
            strokeDasharray="4 4"
            label={{
              value: "Peak",
              position: "top",
              fill: CHART_COLORS.indigo,
              fontSize: 11,
            }}
          />
          <Area
            type="monotone"
            dataKey="rps"
            stroke={CHART_COLORS.blue}
            strokeWidth={2.2}
            fill="url(#cwTrafficFill)"
            activeDot={{ r: 5, fill: CHART_COLORS.indigo }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CostComparisonBarChart({
  options,
  recommendedKey,
  height = 290,
}: {
  options: HostingOptionCost[];
  recommendedKey?: string;
  height?: number;
}) {
  const data = options.map((o) => ({
    name: o.name.replace("On-Demand ", "OD ").replace("Reserved ", "Res. "),
    fullName: o.name,
    total: o.totalMonthlyCostInr,
    isRecommended: o.key === recommendedKey,
    isCompatible: o.isCompatible,
  }));

  return (
    <div style={{ width: "100%", height }} aria-label="Monthly cost comparison bar chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 16, left: 6, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => formatCompactINR(Number(v))}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={68}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value) => [formatINR(Number(value)), "Total Monthly Cost"]}
            labelFormatter={(_, payload) =>
              payload?.[0]?.payload?.fullName ?? ""
            }
          />
          <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={56}>
            {data.map((entry, idx) => (
              <Cell
                key={idx}
                fill={
                  entry.isRecommended
                    ? CHART_COLORS.indigo
                    : entry.isCompatible
                      ? CHART_COLORS.blue
                      : CHART_COLORS.slate
                }
                fillOpacity={entry.isCompatible ? 1 : 0.45}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CostBreakdownStackedChart({
  options,
  height = 290,
}: {
  options: HostingOptionCost[];
  height?: number;
}) {
  const data = options.map((o) => ({
    name: o.name.replace("On-Demand ", "OD ").replace("Reserved ", "Res. "),
    fullName: o.name,
    Compute: o.computeCostInr,
    Storage: o.storageCostInr,
    Transfer: o.transferCostInr,
  }));

  return (
    <div style={{ width: "100%", height }} aria-label="Stacked cost breakdown chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 16, left: 6, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => formatCompactINR(Number(v))}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={68}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value, name) => [formatINR(Number(value)), String(name)]}
            labelFormatter={(_, payload) =>
              payload?.[0]?.payload?.fullName ?? ""
            }
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="Compute" stackId="a" fill={CHART_COLORS.blue} maxBarSize={56} />
          <Bar dataKey="Storage" stackId="a" fill={CHART_COLORS.sky} maxBarSize={56} />
          <Bar
            dataKey="Transfer"
            stackId="a"
            fill={CHART_COLORS.indigo}
            radius={[6, 6, 0, 0]}
            maxBarSize={56}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ElasticityLineChart({
  simulation,
  height = 320,
}: {
  simulation: ElasticitySimulationResult;
  height?: number;
}) {
  return (
    <div style={{ width: "100%", height }} aria-label="24-hour elasticity simulation chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={simulation.points}
          margin={{ top: 12, right: 20, left: 0, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="hourLabel"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            interval={1}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={36}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value, name) => [`${value} instances`, String(name)]}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line
            type="stepAfter"
            dataKey="fixedInstances"
            name="Fixed Peak"
            stroke={CHART_COLORS.slate}
            strokeWidth={1.8}
            strokeDasharray="5 4"
            dot={false}
          />
          <Line
            type="stepAfter"
            dataKey="requiredInstances"
            name="Required"
            stroke={CHART_COLORS.indigo}
            strokeWidth={2.2}
            dot={false}
          />
          <Line
            type="stepAfter"
            dataKey="availableInstances"
            name="Actual Available"
            stroke={CHART_COLORS.blue}
            strokeWidth={2.4}
            dot={(props) => {
              const { cx, cy, index, payload } = props as {
                cx?: number;
                cy?: number;
                index?: number;
                payload?: { isSlaBreach?: boolean; hour?: number };
              };
              const safeKey = payload?.hour ?? index ?? 0;
              if (!cx || !cy || !payload?.isSlaBreach) {
                return <g key={`dot-${safeKey}`} />;
              }
              return (
                <circle
                  key={`breach-${safeKey}`}
                  cx={cx}
                  cy={cy}
                  r={5}
                  fill={CHART_COLORS.rose}
                  stroke="#fff"
                  strokeWidth={1.5}
                />
              );
            }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HybridDistributionChart({
  schedule,
  height = 280,
}: {
  schedule: HybridCandidatePoint["hourlySchedule"];
  height?: number;
}) {
  const data = schedule.map((row) => ({
    hourLabel: formatHourLabel(row.hour),
    Reserved: row.reserved,
    "On-Demand": row.onDemand,
    Required: row.required,
  }));

  return (
    <div style={{ width: "100%", height }} aria-label="Hybrid instance distribution chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="hourLabel"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            interval={2}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={36}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value, name) => [`${value} instances`, String(name)]}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="Reserved" stackId="h" fill={CHART_COLORS.indigo} />
          <Bar
            dataKey="On-Demand"
            stackId="h"
            fill={CHART_COLORS.sky}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BreakEvenChart({
  analysis,
  height = 320,
}: {
  analysis: BreakEvenAnalysisResult;
  height?: number;
}) {
  return (
    <div style={{ width: "100%", height }} aria-label="Cloud vs On-Premise break-even chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={analysis.timeline}
          margin={{ top: 14, right: 20, left: 10, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="month"
            tickFormatter={(m) => `M${m}`}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => formatCompactINR(Number(v))}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={72}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(m) => `Month ${m}`}
            formatter={(value, name) => [formatINR(Number(value)), String(name)]}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {analysis.breakEvenMonth !== null &&
            analysis.breakEvenMonth <= analysis.months && (
              <ReferenceLine
                x={analysis.breakEvenMonth}
                stroke={CHART_COLORS.emerald}
                strokeDasharray="5 4"
                strokeWidth={2}
                label={{
                  value: `Break-even: M${analysis.breakEvenMonth}`,
                  position: "insideTopRight",
                  fill: CHART_COLORS.emerald,
                  fontSize: 11,
                }}
              />
            )}
          <Line
            type="monotone"
            dataKey="cloudCumulativeInr"
            name={analysis.cloudOptionName}
            stroke={CHART_COLORS.blue}
            strokeWidth={2.5}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="onPremiseCumulativeInr"
            name="On-Premise (Upfront + Maint.)"
            stroke={CHART_COLORS.amber}
            strokeWidth={2.5}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ScenarioCompareChart({
  data,
  labelA,
  labelB,
  height = 300,
}: {
  data: Array<{ name: string; costA: number; costB: number }>;
  labelA: string;
  labelB: string;
  height?: number;
}) {
  return (
    <div style={{ width: "100%", height }} aria-label="Side-by-side scenario cost comparison chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 16, left: 6, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => formatCompactINR(Number(v))}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={68}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value, name) => [formatINR(Number(value)), String(name)]}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar
            dataKey="costA"
            name={labelA}
            fill={CHART_COLORS.blue}
            radius={[4, 4, 0, 0]}
            maxBarSize={42}
          />
          <Bar
            dataKey="costB"
            name={labelB}
            fill={CHART_COLORS.indigo}
            radius={[4, 4, 0, 0]}
            maxBarSize={42}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
