import { IndianRupee, Settings2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  CLOUD_CONFIG,
  EFFECTIVE_CAPACITY_RPS,
  VM_SIZE_ORDER,
  getReservedHourlyPrice,
} from "@/config/cloud.config";
import { formatINR } from "@/lib/utils";

export default function RateCardPage() {
  const { pricing, parameters } = CLOUD_CONFIG;

  const rateRows = [
    ...VM_SIZE_ORDER.map((k) => {
      const vm = pricing.iaas[k];
      return {
        resource: `IaaS ${vm.label} (${vm.vCpu} vCPU, ${vm.ramGb} GB RAM)`,
        price: `${formatINR(vm.hourlyPriceInr)}/hour`,
        reservedPrice: `${formatINR(getReservedHourlyPrice(k), true)}/hour (${pricing.reservedDiscountRate * 100}% off)`,
        capacity: `${vm.capacityRps} req/s (eff. ${EFFECTIVE_CAPACITY_RPS[k]} req/s)`,
      };
    }),
    {
      resource: pricing.paas.label,
      price: `${formatINR(pricing.paas.hourlyPriceInr)}/hour`,
      reservedPrice: "—",
      capacity: `${pricing.paas.capacityRps} req/s (eff. ${EFFECTIVE_CAPACITY_RPS.paas} req/s)`,
    },
    {
      resource: pricing.saas.label,
      price: `${formatINR(pricing.saas.monthlyPricePerUserInr)}/user/month`,
      reservedPrice: "—",
      capacity: "Unlimited",
    },
    {
      resource: pricing.onPremise.label,
      price: `${formatINR(pricing.onPremise.serverUpfrontCostInr)} one-time`,
      reservedPrice: "—",
      capacity: `${pricing.onPremise.capacityRps} req/s (eff. ${EFFECTIVE_CAPACITY_RPS.onPremise} req/s)`,
    },
    {
      resource: "On-Premise Maintenance",
      price: `${formatINR(pricing.onPremise.monthlyMaintenancePerServerInr)}/server/month`,
      reservedPrice: "—",
      capacity: "—",
    },
    {
      resource: "Object / Block Storage",
      price: `${formatINR(pricing.storagePerGbMonthInr)}/GB/month`,
      reservedPrice: "—",
      capacity: "—",
    },
    {
      resource: "Outbound Data Transfer",
      price: `${formatINR(pricing.dataTransferOutPerGbInr)}/GB`,
      reservedPrice: "—",
      capacity: "—",
    },
  ];

  const paramRows = [
    ["Target Utilization", `${parameters.targetUtilization * 100}%`],
    ["Minimum Instances", String(parameters.minInstances)],
    ["Scale-Up Delay", `${parameters.scaleUpDelayHours} hour`],
    ["PaaS Max Scale-Up Rate", `+${parameters.paasMaxScaleUpPerHour} instance/hour`],
    ["Hours per Day", String(parameters.hoursPerDay)],
    ["Days per Month", String(parameters.daysPerMonth)],
    ["Hours per Month", String(parameters.hoursPerMonth)],
    ["On-Premise Amortization Period", `${pricing.onPremise.amortizationMonths} months`],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            {CLOUD_CONFIG.providerName} Rate Card
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Single source of truth imported directly from{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
              src/config/cloud.config.ts
            </code>
            . Fictional provider pricing used for Cloud Hackathon 2026.
          </p>
        </div>
        <Badge variant="indigo">Config v{CLOUD_CONFIG.configVersion}</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <IndianRupee className="h-4 w-4 text-primary" />
            Resource Pricing &amp; Capacity
          </CardTitle>
          <CardDescription>
            Effective capacity accounts for the {parameters.targetUtilization * 100}% target utilization headroom rule.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="py-2.5 pr-4">Resource</th>
                  <th className="py-2.5 px-3">Price</th>
                  <th className="py-2.5 px-3">Reserved Rate</th>
                  <th className="py-2.5 pl-3">Rated &amp; Effective Capacity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {rateRows.map((row) => (
                  <tr key={row.resource}>
                    <td className="py-3 pr-4 font-medium">{row.resource}</td>
                    <td className="py-3 px-3 font-mono text-xs">{row.price}</td>
                    <td className="py-3 px-3 font-mono text-xs text-muted-foreground">
                      {row.reservedPrice}
                    </td>
                    <td className="py-3 pl-3 text-xs text-muted-foreground">
                      {row.capacity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-primary" />
              System Parameters
            </CardTitle>
            <CardDescription>
              Shared constants applied across cost, elasticity, optimization, and break-even engines.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="divide-y divide-border/70 text-sm">
              {paramRows.map(([label, val]) => (
                <div key={label} className="flex items-center justify-between py-2.5">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-mono font-semibold text-foreground">{val}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Billing &amp; Simulation Assumptions
            </CardTitle>
            <CardDescription>
              Transparent policies for storage, transfer, amortization, and scaling delay.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-xs text-muted-foreground list-disc pl-4 leading-relaxed">
              {CLOUD_CONFIG.assumptions.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
