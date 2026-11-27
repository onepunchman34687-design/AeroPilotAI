import { useMemo, useState } from "react";
import { Building2, DoorOpen, PlaneLanding, PlaneTakeoff, RefreshCw, Wrench } from "lucide-react";
import { useApi } from "../hooks/useApi";
import { api, formatApiError } from "../lib/api";
import type { AirportActivity, AirportRecord } from "../lib/types";
import { cn, statusMeta } from "../lib/utils";
import {
  Badge,
  Button,
  EmptyState,
  InlineAlert,
  LoadingBlock,
  PageHeader,
  Panel,
  SectionTitle,
  toast,
} from "../components/ui";

export default function Airports() {
  const airports = useApi<{ airports: AirportRecord[] }>("/airports");
  const activity = useApi<{ activity: AirportActivity[] }>("/airports/activity");
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [busyGate, setBusyGate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const list = airports.data?.airports ?? [];
  const selected = list.find((airport) => airport.code === selectedCode) ?? list[0];
  const activityMap = useMemo(
    () => new Map((activity.data?.activity ?? []).map((item) => [item.code, item])),
    [activity.data],
  );

  const stats = useMemo(() => {
    const gates = list.flatMap((airport) => airport.terminals.flatMap((terminal) => terminal.gates));
    const occupied = gates.filter((gate) => gate.flights.length > 0).length;
    const maintenance = gates.filter((gate) => gate.status === "MAINTENANCE").length;
    return {
      airports: list.length,
      terminals: list.reduce((sum, airport) => sum + airport.terminals.length, 0),
      gates: gates.length,
      occupied,
      available: gates.length - occupied - maintenance,
      maintenance,
    };
  }, [list]);

  async function toggleGate(airportId: string, gateId: string, code: string, status: string) {
    setBusyGate(gateId);
    setError(null);
    try {
      await api(`/gates/${gateId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: status === "MAINTENANCE" ? "AVAILABLE" : "MAINTENANCE" }),
      });
      toast(status === "MAINTENANCE" ? `Gate ${code} reopened` : `Gate ${code} closed for maintenance`);
      airports.refetch();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusyGate(null);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Network infrastructure"
        title="Airport & gates"
        subtitle="Terminal and gate inventory with live occupancy. Closing a gate removes it from assignment."
        actions={
          <Button variant="ghost" size="sm" onClick={airports.refetch} icon={<RefreshCw className="h-3.5 w-3.5" />}>
            Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { label: "Airports", value: stats.airports, icon: Building2 },
          { label: "Terminals", value: stats.terminals, icon: DoorOpen },
          { label: "Gates", value: stats.gates, icon: DoorOpen },
          { label: "In use", value: stats.occupied, icon: PlaneTakeoff },
          { label: "Available", value: stats.available, icon: PlaneLanding },
        ].map((item) => (
          <Panel key={item.label} className="flex items-center gap-2.5 p-3.5">
            <item.icon className="h-3.5 w-3.5 text-cyanx-300" />
            <div>
              <p className="text-[9.5px] uppercase tracking-wider text-slate-500">{item.label}</p>
              <p className="text-[15px] font-semibold text-white">{item.value}</p>
            </div>
          </Panel>
        ))}
      </div>

      {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}

      {airports.loading && !airports.data ? (
        <LoadingBlock label="Loading airport infrastructure…" />
      ) : airports.error ? (
        <InlineAlert tone="error">{airports.error}</InlineAlert>
      ) : list.length === 0 ? (
        <EmptyState icon={<Building2 className="h-5 w-5" />} title="No airports configured" />
      ) : (
        <>
          <div className="scrollbar-none flex gap-2 overflow-x-auto pb-1">
            {list.map((airport) => {
              const active = selected?.code === airport.code;
              const info = activityMap.get(airport.code);
              return (
                <button
                  key={airport.id}
                  onClick={() => setSelectedCode(airport.code)}
                  className={cn(
                    "min-w-[168px] rounded-xl border p-3 text-left transition",
                    active
                      ? "border-cyanx-500/35 bg-cyanx-500/[0.07]"
                      : "border-white/[0.07] bg-ink-900/60 hover:border-white/15",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className={cn("font-mono text-[13px] font-semibold", active ? "text-cyanx-300" : "text-white")}>
                      {airport.code}
                    </span>
                    <span className="text-[10px] text-slate-500">{airport.terminals.length} terminals</span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-300">{airport.city}</p>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {info ? `${info.departures} dep · ${info.arrivals} arr` : "—"}
                  </p>
                </button>
              );
            })}
          </div>

          {selected ? (
            <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
              <Panel className="overflow-hidden">
                <div className="border-b border-white/[0.06] p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] font-semibold text-white">{selected.name}</h2>
                    <Badge tone="cyan" className="font-mono">
                      {selected.code}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {selected.city}, {selected.country} · timezone {selected.timezone}
                  </p>
                </div>

                <div className="space-y-4 p-4">
                  {selected.terminals.map((terminal) => (
                    <div key={terminal.id}>
                      <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-[12px] font-semibold text-slate-200">{terminal.name}</h3>
                        <span className="text-[10px] text-slate-500">
                          {terminal.gates.filter((gate) => gate.flights.length > 0).length}/{terminal.gates.length} in use
                        </span>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {terminal.gates.map((gate) => {
                          const activeFlight = gate.flights[0];
                          const closed = gate.status === "MAINTENANCE";
                          return (
                            <div
                              key={gate.id}
                              className={cn(
                                "rounded-lg border p-2.5 transition",
                                closed
                                  ? "border-rose-400/20 bg-rose-500/[0.04]"
                                  : activeFlight
                                    ? "border-cyanx-500/20 bg-cyanx-500/[0.04]"
                                    : "border-white/[0.07] bg-white/[0.015]",
                              )}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-mono text-[12px] font-medium text-white">{gate.code}</span>
                                <span
                                  className={cn(
                                    "text-[9px] uppercase tracking-wider",
                                    closed ? "text-rose-300" : activeFlight ? "text-cyanx-300" : "text-emerald-300",
                                  )}
                                >
                                  {closed ? "closed" : activeFlight ? "in use" : "free"}
                                </span>
                              </div>
                              {activeFlight ? (
                                <div className="mt-1">
                                  <p className="font-mono text-[10.5px] text-slate-300">{activeFlight.flightNumber}</p>
                                  <p className="text-[9.5px] text-slate-500">
                                    {activeFlight.status.toLowerCase().replaceAll("_", " ")}
                                  </p>
                                </div>
                              ) : (
                                <p className="mt-1 text-[9.5px] text-slate-600">No assignment</p>
                              )}
                              <button
                                type="button"
                                disabled={busyGate === gate.id}
                                onClick={() => toggleGate(selected.id, gate.id, gate.code, gate.status)}
                                className={cn(
                                  "mt-2 inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9.5px] transition disabled:opacity-50",
                                  closed
                                    ? "border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/10"
                                    : "border-white/10 text-slate-400 hover:border-rose-400/30 hover:text-rose-300",
                                )}
                              >
                                <Wrench className="h-2.5 w-2.5" />
                                {closed ? "Reopen gate" : "Close gate"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>

              <div className="space-y-4">
                <Panel className="p-4">
                  <SectionTitle title="Station activity" subtitle="Today's simulated movements" />
                  <div className="mt-3 space-y-2">
                    {(() => {
                      const info = activityMap.get(selected.code);
                      if (!info) {
                        return <p className="text-[11px] text-slate-500">No activity recorded.</p>;
                      }
                      return (
                        <>
                          {[
                            { label: "Departures", value: info.departures },
                            { label: "Arrivals", value: info.arrivals },
                            { label: "Delayed movements", value: info.delayed },
                            { label: "Passengers handled", value: info.passengers.toLocaleString("en-IN") },
                            { label: "Gates", value: info.gates },
                          ].map((row) => (
                            <div
                              key={row.label}
                              className="flex items-center justify-between rounded-lg border border-white/[0.05] bg-white/[0.015] px-2.5 py-2"
                            >
                              <span className="text-[11px] text-slate-400">{row.label}</span>
                              <span className="text-[12px] font-medium text-slate-100">{row.value}</span>
                            </div>
                          ))}
                        </>
                      );
                    })()}
                  </div>
                </Panel>

                <Panel className="p-4">
                  <SectionTitle title="Network stations" subtitle="All airports in the demo network" />
                  <div className="mt-3 space-y-1.5">
                    {list.map((airport) => {
                      const info = activityMap.get(airport.code);
                      return (
                        <button
                          key={airport.id}
                          onClick={() => setSelectedCode(airport.code)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/[0.05] bg-white/[0.015] px-2.5 py-2 text-left transition hover:border-white/15"
                        >
                          <span className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-cyanx-300">{airport.code}</span>
                            <span className="text-[10.5px] text-slate-400">{airport.city}</span>
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {info ? `${info.departures + info.arrivals} movements` : "—"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-[10px] leading-relaxed text-slate-600">
                    Gate conflicts are validated over the full flight window plus a 30-minute turn-around buffer.
                  </p>
                </Panel>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
