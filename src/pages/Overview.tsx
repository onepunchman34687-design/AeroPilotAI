import { NavLink } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Ban,
  Gauge,
  Plane,
  PlaneTakeoff,
  Radio,
  RefreshCw,
  Sparkles,
  Users,
} from "lucide-react";
import { useApi } from "../hooks/useApi";
import type { OverviewData } from "../lib/types";
import { classLabel, cn, formatTime, pct, relativeTime, statusMeta } from "../lib/utils";
import { StatRibbon } from "../components/StatCard";
import { NetworkHorizon } from "../components/NetworkHorizon";
import { ChartCard, DonutChart, FlightActivityChart } from "../components/Charts";
import {
  Badge,
  Button,
  LoadingBlock,
  Panel,
  ProgressBar,
  SectionTitle,
  StatusBadge,
} from "../components/ui";

const SEVERITY_DOT: Record<string, string> = {
  INFO: "bg-sky-400",
  WARNING: "bg-ember-400",
  CRITICAL: "bg-flame-400",
};

const primaryLink =
  "btn-accent inline-flex items-center justify-center gap-2 rounded-md px-3.5 py-2 text-[13px] font-medium transition duration-200 ease-smooth active:translate-y-px";

const secondaryLink =
  "inline-flex items-center justify-center gap-2 rounded-md border border-white/[0.11] bg-white/[0.035] px-3.5 py-2 text-[13px] font-medium text-slate-200 transition duration-200 ease-smooth hover:border-white/[0.22] hover:bg-white/[0.06] active:translate-y-px";

export default function Overview() {
  const { data, loading, error, refetch } = useApi<OverviewData>("/overview");

  if (loading && !data) return <LoadingBlock label="Loading network overview…" />;
  if (error || !data) {
    return (
      <Panel className="flex flex-col items-center gap-3 p-10 text-center">
        <AlertTriangle className="h-5 w-5 text-ember-400" />
        <p className="text-sm text-slate-300">{error ?? "Overview unavailable"}</p>
        <Button size="sm" onClick={refetch} icon={<RefreshCw className="h-3.5 w-3.5" />}>
          Retry
        </Button>
      </Panel>
    );
  }

  const { stats, airportActivity, recentFlights, notifications, passengerDistribution } = data;
  const topAirport = airportActivity[0];
  const totalAircraftFlights = data.aircraft.length;

  const legend = [
    { label: "In air", value: stats.airborne, color: "bg-sky-400" },
    { label: "Boarding", value: stats.boarding, color: "bg-signal-400" },
    { label: "Delayed", value: stats.delayed, color: "bg-ember-400" },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* ---------------------------------------------------------------- hero */}
      <section className="panel relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 grid-lines opacity-40" />
        <div
          aria-hidden
          className="pointer-events-none absolute -left-28 -top-36 h-72 w-72 rounded-full bg-signal-500/[0.07] blur-3xl"
        />

        <div className="relative grid items-center lg:grid-cols-[minmax(0,0.98fr)_minmax(0,1.02fr)]">
          <div className="p-5 sm:p-7 lg:pr-2">
            <p className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.028] px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-jade-400 opacity-70 animate-pulse-ring" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-jade-400" />
              </span>
              Live simulation
              <span className="text-slate-700">/</span>
              <span className="font-mono text-[9.5px] font-normal normal-case tracking-normal text-slate-400">
                {data.operationsDate}
              </span>
            </p>

            <h1 className="mt-4 font-display text-[29px] font-semibold leading-[1.08] tracking-[-0.02em] text-white sm:text-[36px]">
              Every flight, gate and passenger{" "}
              <span className="block bg-gradient-to-r from-signal-300 to-ai-300 bg-clip-text text-transparent">
                on one control surface.
              </span>
            </h1>

            <p className="mt-4 max-w-lg text-[13px] leading-relaxed text-slate-400">
              AeroPilot runs the operating day across six stations — schedule, boarding, gates and fleet — and
              answers questions from the same records you see here. Every change it proposes waits for your
              approval before it touches the board.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <NavLink to="/assistant" className={primaryLink}>
                <Sparkles className="h-3.5 w-3.5" />
                Ask AeroPilot
                <ArrowRight className="h-3.5 w-3.5 opacity-70" />
              </NavLink>
              <NavLink to="/operations" className={secondaryLink}>
                Open live board
              </NavLink>
              <Button variant="ghost" size="sm" onClick={refetch} icon={<RefreshCw className="h-3.5 w-3.5" />}>
                Refresh
              </Button>
            </div>
          </div>

          <div className="relative flex flex-col justify-center border-t border-white/[0.05] px-4 pb-4 pt-6 sm:px-6 lg:h-full lg:border-l lg:border-t-0 lg:py-6 lg:pl-6">
            <NetworkHorizon airports={airportActivity} flights={recentFlights} />

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.05] pt-3">
              {legend.map((item) => (
                <span key={item.label} className="inline-flex items-baseline gap-1.5">
                  <span className={cn("h-1.5 w-1.5 translate-y-[-1px] rounded-full", item.color)} />
                  <span className="text-[10px] uppercase tracking-[0.14em] text-slate-500">{item.label}</span>
                  <span className="font-mono text-[11px] font-medium tabular-nums text-slate-200">
                    {item.value}
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ metrics */}
      <StatRibbon
        items={[
          {
            label: "Flights today",
            value: stats.totalFlights,
            hint: `${stats.landed} landed · ${stats.scheduled} still scheduled`,
            icon: PlaneTakeoff,
            tone: "cyan",
          },
          {
            label: "Currently airborne",
            value: stats.airborne,
            hint: "En-route sectors in the simulated airspace",
            icon: Radio,
            tone: "sky",
          },
          {
            label: "Boarding now",
            value: stats.boarding,
            hint: `${stats.checkedIn} passengers checked in`,
            icon: Users,
            tone: "indigo",
          },
          {
            label: "Delayed flights",
            value: stats.delayed,
            hint: "Requires disruption handling",
            icon: AlertTriangle,
            tone: "amber",
          },
          {
            label: "Cancelled",
            value: stats.cancelled,
            hint: "Re-accommodation in progress",
            icon: Ban,
            tone: "rose",
          },
          {
            label: "Total passengers",
            value: stats.totalPassengers.toLocaleString("en-IN"),
            hint: `${stats.loadFactorPct}% network load factor`,
            icon: Users,
            tone: "emerald",
          },
          {
            label: "Aircraft available",
            value: `${stats.availableAircraft}/${stats.totalAircraft}`,
            hint: `${stats.totalAircraft - stats.availableAircraft} committed or in maintenance`,
            icon: Plane,
            tone: "cyan",
          },
          {
            label: "Airport activity",
            value: airportActivity.length,
            hint: topAirport ? `${topAirport.code} busiest · ${topAirport.total} movements` : "No movements",
            icon: Gauge,
            tone: "indigo",
          },
        ]}
      />

      {/* -------------------------------------------------------------- charts */}
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard
          className="lg:col-span-2"
          title="Flight activity"
          subtitle="Scheduled departures and arrivals by hour"
          action={<Badge tone="cyan">24h window</Badge>}
        >
          <FlightActivityChart data={data.hourly} />
        </ChartCard>

        <ChartCard title="Passenger distribution" subtitle="Booking mix by cabin">
          {passengerDistribution.length ? (
            <DonutChart data={passengerDistribution} height={260} />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              No passengers booked yet
            </div>
          )}
        </ChartCard>
      </div>

      {/* --------------------------------------------------------------- board */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel className="overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
            <SectionTitle title="Movement board" subtitle="Live sectors and next departures" />
            <NavLink to="/operations" className="link-quiet flex items-center gap-1 text-[11.5px]">
              Flight operations <ArrowUpRight className="h-3 w-3" />
            </NavLink>
          </div>
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Flight</th>
                  <th>Route</th>
                  <th>Departure</th>
                  <th>Gate</th>
                  <th>Load</th>
                  <th className="text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentFlights.map((flight) => {
                  const meta = statusMeta(flight.status);
                  return (
                    <tr key={flight.id}>
                      <td>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[12px] font-medium text-white">{flight.flightNumber}</span>
                          {flight.delayMinutes > 0 ? (
                            <span className="font-mono text-[10px] text-ember-300">+{flight.delayMinutes}m</span>
                          ) : null}
                        </div>
                        <p className="text-[10px] text-slate-600">{flight.aircraft ?? "Unassigned"}</p>
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5 font-mono text-[12px] text-slate-200">
                          <span>{flight.departure.code}</span>
                          <span className="text-slate-700">→</span>
                          <span>{flight.arrival.code}</span>
                        </div>
                        <p className="text-[10px] text-slate-600">
                          {flight.departure.city} → {flight.arrival.city}
                        </p>
                      </td>
                      <td>
                        <p className="font-mono text-[12px] tabular-nums text-slate-200">
                          {formatTime(flight.scheduledDeparture)}
                        </p>
                        <p className="text-[10px] text-slate-600">{flight.terminal ?? "Terminal TBA"}</p>
                      </td>
                      <td>
                        <span className="inline-flex min-w-8 justify-center rounded border border-white/[0.09] bg-white/[0.035] px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
                          {flight.gate ?? "—"}
                        </span>
                      </td>
                      <td className="min-w-[92px]">
                        <div className="flex items-center gap-2">
                          <ProgressBar
                            value={flight.occupancyPct}
                            tone={flight.occupancyPct > 90 ? "amber" : "cyan"}
                            className="w-14"
                          />
                          <span className="font-mono text-[11px] tabular-nums text-slate-400">
                            {flight.occupancyPct}%
                          </span>
                        </div>
                        <p className="mt-1 text-[10px] text-slate-600">
                          {flight.bookedCount}/{flight.capacity} seats
                        </p>
                      </td>
                      <td className="text-right">
                        <span className={cn("chip", meta.className)}>
                          <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
                          {meta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel className="p-4 sm:p-5">
            <SectionTitle
              title="Operational pulse"
              subtitle="Simulated performance"
              action={
                <Badge tone={stats.onTimePct >= 80 ? "emerald" : "amber"}>{stats.onTimePct}% on time</Badge>
              }
            />
            <div className="mt-4 space-y-3.5">
              {[
                { label: "Network load factor", value: stats.loadFactorPct, tone: "cyan" as const },
                {
                  label: "Check-in completion",
                  value: pct(stats.checkedIn, stats.totalPassengers),
                  tone: "emerald" as const,
                },
                {
                  label: "Boarded passengers",
                  value: pct(stats.boarded, Math.max(stats.checkedIn, 1)),
                  tone: "emerald" as const,
                },
                {
                  label: "Disruption rate",
                  value: pct(stats.delayed + stats.cancelled, Math.max(stats.totalFlights, 1)),
                  tone: "amber" as const,
                },
              ].map((item) => (
                <div key={item.label}>
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">{item.label}</span>
                    <span className="font-mono font-medium tabular-nums text-slate-200">{item.value}%</span>
                  </div>
                  <ProgressBar value={item.value} tone={item.tone} />
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/[0.05] pt-3.5">
              {["ECONOMY", "PREMIUM", "BUSINESS"].map((cabin) => {
                const entry = passengerDistribution.find((item) => item.name === cabin);
                return (
                  <div key={cabin} className="rounded-md border border-white/[0.05] bg-white/[0.015] px-2 py-2">
                    <p className="text-[9px] uppercase tracking-[0.12em] text-slate-600">{classLabel(cabin)}</p>
                    <p className="mt-1 font-mono text-[13px] font-semibold tabular-nums text-slate-100">
                      {entry ? entry.value.toLocaleString("en-IN") : 0}
                    </p>
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel className="p-4 sm:p-5">
            <SectionTitle
              title="Live alerts"
              subtitle="Unread operational notices"
              action={
                <NavLink to="/alerts" className="text-[11px] text-signal-300 transition hover:text-signal-200">
                  View all
                </NavLink>
              }
            />
            <div className="mt-3 space-y-2">
              {notifications.length ? (
                notifications.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start gap-2.5 rounded-md border border-white/[0.045] bg-white/[0.012] px-2.5 py-2"
                  >
                    <span
                      className={cn(
                        "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                        SEVERITY_DOT[item.severity] ?? "bg-slate-400",
                      )}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-medium text-slate-200">{item.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-slate-500">{item.message}</p>
                      <p className="mt-1 font-mono text-[9.5px] text-slate-600">{relativeTime(item.createdAt)}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="rounded-md border border-dashed border-white/10 px-3 py-6 text-center text-[11px] text-slate-500">
                  No open alerts. The operation is stable.
                </p>
              )}
            </div>
          </Panel>
        </div>
      </div>

      {/* ------------------------------------------------------------ network */}
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Panel className="p-4 sm:p-5">
          <SectionTitle
            title="Airport activity"
            subtitle="Movements handled per station today"
            action={<Badge tone="neutral">{airportActivity.length} stations</Badge>}
          />
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {airportActivity.map((airport) => (
              <div
                key={airport.code}
                className="flex items-center gap-3 rounded-lg border border-white/[0.05] bg-white/[0.015] px-3 py-2.5 transition duration-200 hover:border-white/[0.1] hover:bg-white/[0.025]"
              >
                <div className="flex h-9 w-12 flex-col items-center justify-center rounded-md border border-signal-500/20 bg-signal-500/[0.06]">
                  <span className="font-mono text-[11px] font-semibold tracking-[0.04em] text-signal-300">
                    {airport.code}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium text-slate-200">{airport.city}</p>
                  <p className="text-[10px] text-slate-500">
                    {airport.departures} departures · {airport.arrivals} arrivals
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[13px] font-semibold tabular-nums text-white">{airport.total}</p>
                  <p className="text-[9px] uppercase tracking-[0.1em] text-slate-600">movements</p>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="p-4 sm:p-5">
          <SectionTitle
            title="Fleet readiness"
            subtitle={`${totalAircraftFlights} aircraft in the demo fleet`}
          />
          <div className="mt-3 space-y-2">
            {data.aircraft.map((aircraft) => (
              <div
                key={aircraft.id}
                className="flex items-center justify-between gap-3 rounded-md border border-white/[0.045] bg-white/[0.012] px-2.5 py-2"
              >
                <div className="min-w-0">
                  <p className="font-mono text-[11.5px] text-slate-200">{aircraft.registration}</p>
                  <p className="text-[10px] text-slate-600">
                    {aircraft.model} · {aircraft.capacity} seats
                  </p>
                </div>
                <Badge
                  tone={
                    aircraft.status === "AVAILABLE"
                      ? "emerald"
                      : aircraft.status === "MAINTENANCE"
                        ? "rose"
                        : "indigo"
                  }
                >
                  {aircraft.status.replaceAll("_", " ").toLowerCase()}
                </Badge>
              </div>
            ))}
          </div>
          <div className="mt-3.5 flex items-center justify-between rounded-md border border-white/[0.05] bg-white/[0.015] px-2.5 py-2">
            <span className="text-[10.5px] text-slate-500">Board status</span>
            <StatusBadge status={stats.delayed > 2 ? "DELAYED" : "SCHEDULED"} />
          </div>
        </Panel>
      </div>

      <p className="text-center text-[10px] leading-relaxed text-slate-600">
        AeroPilot AI is a simulated airline operations environment. Flight, passenger and gate data is fictional and
        does not reflect real-time aviation information.
      </p>
    </div>
  );
}
