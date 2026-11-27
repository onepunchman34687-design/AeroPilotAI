import { AlertTriangle, Gauge, RefreshCw, TrendingUp } from "lucide-react";
import { useApi } from "../hooks/useApi";
import type { AnalyticsData } from "../lib/types";
import { cn, inr, statusMeta } from "../lib/utils";
import { ChartCard, DonutChart, PerformanceLine, SimpleBarChart } from "../components/Charts";
import { StatCard } from "../components/StatCard";
import {
  Badge,
  Button,
  InlineAlert,
  LoadingBlock,
  PageHeader,
  Panel,
  ProgressBar,
  SectionTitle,
} from "../components/ui";

export default function Analytics() {
  const { data, loading, error, refetch } = useApi<AnalyticsData>("/analytics");

  if (loading && !data) return <LoadingBlock label="Compiling operational analytics…" />;
  if (error || !data) {
    return (
      <InlineAlert tone="error" className="mt-4">
        {error ?? "Analytics unavailable"}
        <Button size="sm" variant="ghost" className="ml-2" onClick={refetch}>
          Retry
        </Button>
      </InlineAlert>
    );
  }

  const { kpis } = data;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Performance intelligence"
        title="Operational analytics"
        subtitle={`Simulated performance for ${data.operationsDate}. Load factor, punctuality, cabin mix and fleet utilisation.`}
        actions={
          <Button variant="ghost" size="sm" onClick={refetch} icon={<RefreshCw className="h-3.5 w-3.5" />}>
            Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Load factor"
          value={`${kpis.loadFactorPct}%`}
          hint={`${kpis.totalBooked.toLocaleString("en-IN")} of ${kpis.totalCapacity.toLocaleString("en-IN")} seats`}
          icon={Gauge}
          tone="cyan"
        />
        <StatCard
          label="On-time performance"
          value={`${kpis.onTimePct}%`}
          hint="Landed within 15 minutes of schedule"
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          label="Avg delay"
          value={`${kpis.avgDelayMinutes} min`}
          hint={`${kpis.cancellationRatePct}% cancellation rate`}
          icon={AlertTriangle}
          tone="amber"
        />
        <StatCard
          label="Revenue estimate"
          value={`₹${Math.round(kpis.revenueEstimate / 100000)}L`}
          hint={`${kpis.checkInRatePct}% check-in completion`}
          icon={TrendingUp}
          tone="indigo"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard
          className="lg:col-span-2"
          title="Departures & demand by hour"
          subtitle="Scheduled departures against booked passengers"
          action={<Badge tone="cyan">{data.hourly.reduce((sum, item) => sum + item.departures, 0)} sectors</Badge>}
        >
          <div className="flex h-full flex-col gap-2">
            <SimpleBarChart
              data={data.hourly}
              dataKey="passengers"
              xKey="hour"
              color="#5b8cff"
              name="Passengers"
              height={200}
            />
            <div className="flex items-center justify-between px-1 text-[10px] text-slate-500">
              <span>Booked passengers per departure hour</span>
              <span className="text-slate-400">
                peak {data.hourly.reduce((best, item) => (item.departures > best.departures ? item : best), data.hourly[0] ?? { hour: "—", departures: 0 }).hour}
              </span>
            </div>
          </div>
        </ChartCard>

        <ChartCard title="Status mix" subtitle="Flights by operational status">
          <DonutChart data={data.statusMix} height={250} innerRadius={52} outerRadius={80} />
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard
          className="lg:col-span-2"
          title="Highest-demand routes"
          subtitle="Passengers carried on each city pair"
        >
          <SimpleBarChart
            data={data.topRoutes.map((route) => ({ ...route, route: route.route.replace("-", " → ") }))}
            dataKey="passengers"
            xKey="route"
            layout="horizontal"
            color="#22c3d9"
            name="Passengers"
            height={280}
          />
        </ChartCard>

        <ChartCard title="Cabin mix" subtitle="Passengers by travel class">
          <DonutChart data={data.classMix} height={250} innerRadius={52} outerRadius={80} />
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard title="On-time trend" subtitle="Punctuality by departure window (%)">
          <PerformanceLine data={data.onTimeTrend} dataKey="onTime" xKey="window" name="On time" color="#34d399" />
        </ChartCard>

        <Panel className="p-4 sm:p-5">
          <SectionTitle title="Delay analysis" subtitle="Longest disruptions with recorded reasons" />
          <div className="mt-3 space-y-2">
            {data.delaysByReason.length ? (
              data.delaysByReason.map((item) => (
                <div key={item.flight} className="rounded-lg border border-white/[0.06] bg-white/[0.015] px-2.5 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11.5px] text-slate-200">{item.flight}</span>
                    <span className="text-[11px] font-medium text-amber-300">+{item.delay} min</span>
                  </div>
                  <p className="mt-0.5 text-[10px] leading-snug text-slate-500">{item.reason}</p>
                </div>
              ))
            ) : (
              <p className="rounded-lg border border-dashed border-white/10 py-8 text-center text-[11px] text-slate-500">
                No delays recorded for this operations day.
              </p>
            )}
          </div>
        </Panel>

        <Panel className="p-4 sm:p-5">
          <SectionTitle title="Fleet utilisation" subtitle="Sectors operated by each aircraft" />
          <div className="mt-3 space-y-3">
            {data.fleetUtilisation.map((aircraft) => (
              <div key={aircraft.registration}>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-mono text-slate-300">{aircraft.registration}</span>
                  <span className="text-slate-500">
                    {aircraft.flights} sectors · {aircraft.capacity} seats
                  </span>
                </div>
                <ProgressBar
                  value={aircraft.utilisationPct}
                  tone={aircraft.status === "MAINTENANCE" ? "rose" : "cyan"}
                />
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-3">
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2">
              <p className="text-[9.5px] uppercase tracking-wider text-slate-500">Reservations</p>
              <p className="text-[13px] font-semibold text-white">{kpis.reservations.toLocaleString("en-IN")}</p>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2">
              <p className="text-[9.5px] uppercase tracking-wider text-slate-500">Revenue</p>
              <p className="text-[13px] font-semibold text-white">{inr(kpis.revenueEstimate)}</p>
            </div>
          </div>
        </Panel>
      </div>

      <Panel className="overflow-hidden">
        <div className="border-b border-white/[0.06] px-4 py-3.5">
          <SectionTitle title="Route performance" subtitle="Load factor and punctuality contribution by city pair" />
        </div>
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Route</th>
                <th>Sectors</th>
                <th>Passengers</th>
                <th>Capacity</th>
                <th>Load factor</th>
                <th>Delay minutes</th>
              </tr>
            </thead>
            <tbody>
              {data.topRoutes.map((route) => (
                <tr key={route.route}>
                  <td className="font-mono text-[12px] text-slate-200">{route.route.replace("-", " → ")}</td>
                  <td className="tabular-nums">{route.flights}</td>
                  <td className="tabular-nums">{route.passengers.toLocaleString("en-IN")}</td>
                  <td className="tabular-nums">{route.capacity.toLocaleString("en-IN")}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <ProgressBar value={route.loadFactorPct} className="w-16" />
                      <span className={cn("text-[11px] tabular-nums", route.loadFactorPct > 85 ? "text-emerald-300" : "text-slate-400")}>
                        {route.loadFactorPct}%
                      </span>
                    </div>
                  </td>
                  <td className={cn("tabular-nums", route.delay > 0 ? "text-amber-300" : "text-slate-400")}>
                    {route.delay}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-slate-600">
        <span>Revenue is an estimate derived from booked passengers and cabin fares.</span>
        <span className="text-slate-700">•</span>
        <span>All figures are simulated and refreshed from the operations database.</span>
        <span className="ml-auto flex items-center gap-1.5">
          {data.statusMix.map((item) => (
            <span key={item.name} className="chip border-white/10 bg-white/[0.03] text-slate-400">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: statusMeta(item.name).chart }} />
              {statusMeta(item.name).label} {item.value}
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}
