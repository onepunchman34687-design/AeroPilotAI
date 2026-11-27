import { useState } from "react";
import { Plane, RefreshCw, Settings2, ShieldCheck, Wrench } from "lucide-react";
import { useApi } from "../hooks/useApi";
import { api, formatApiError } from "../lib/api";
import type { AircraftRecord } from "../lib/types";
import { cn, formatDate, formatTime, statusMeta } from "../lib/utils";
import {
  Badge,
  Button,
  EmptyState,
  InlineAlert,
  LoadingBlock,
  PageHeader,
  Panel,
  ProgressBar,
  SectionTitle,
  StatusBadge,
  toast,
} from "../components/ui";

const STATUS_OPTIONS: Array<{ value: AircraftRecord["status"]; label: string }> = [
  { value: "AVAILABLE", label: "Available" },
  { value: "IN_SERVICE", label: "In service" },
  { value: "MAINTENANCE", label: "Maintenance" },
];

export default function Fleet() {
  const { data, loading, error, refetch } = useApi<{ aircraft: AircraftRecord[] }>("/aircraft");
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const aircraft = data?.aircraft ?? [];

  const counts = {
    available: aircraft.filter((item) => item.status === "AVAILABLE").length,
    inService: aircraft.filter((item) => item.status === "IN_SERVICE").length,
    maintenance: aircraft.filter((item) => item.status === "MAINTENANCE").length,
    seats: aircraft.reduce((sum, item) => sum + item.capacity, 0),
  };

  async function changeStatus(record: AircraftRecord, status: AircraftRecord["status"]) {
    setBusy(record.id);
    setActionError(null);
    try {
      await api(`/aircraft/${record.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast(`${record.registration} marked ${status.replaceAll("_", " ").toLowerCase()}`);
      refetch();
    } catch (err) {
      setActionError(formatApiError(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Fleet control"
        title="Aircraft fleet"
        subtitle="Track availability, engineering status and utilisation across the simulated fleet."
        actions={
          <Button variant="ghost" size="sm" onClick={refetch} icon={<RefreshCw className="h-3.5 w-3.5" />}>
            Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Fleet size", value: aircraft.length, hint: "Aircraft on the register" },
          { label: "Available", value: counts.available, hint: "Ready for assignment" },
          { label: "In service", value: counts.inService, hint: "Committed to the schedule" },
          { label: "Maintenance", value: counts.maintenance, hint: "Blocked from assignment" },
        ].map((item) => (
          <Panel key={item.label} className="p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-500">{item.label}</p>
            <p className="mt-1.5 text-xl font-semibold tabular-nums text-white">{item.value}</p>
            <p className="mt-1 text-[10.5px] text-slate-500">{item.hint}</p>
          </Panel>
        ))}
      </div>

      {actionError ? <InlineAlert tone="error">{actionError}</InlineAlert> : null}

      {loading && !data ? (
        <LoadingBlock label="Loading fleet records…" />
      ) : error ? (
        <InlineAlert tone="error">{error}</InlineAlert>
      ) : aircraft.length === 0 ? (
        <EmptyState icon={<Plane className="h-5 w-5" />} title="No aircraft in the fleet" />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {aircraft.map((record) => (
            <Panel key={record.id} className="overflow-hidden">
              <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[14px] font-semibold text-white">{record.registration}</span>
                    <Badge
                      tone={
                        record.status === "AVAILABLE"
                          ? "emerald"
                          : record.status === "MAINTENANCE"
                            ? "rose"
                            : "indigo"
                      }
                    >
                      {record.status.replaceAll("_", " ").toLowerCase()}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {record.manufacturer} {record.model} · {record.capacity} seats
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03]">
                  <Plane className="h-4 w-4 text-cyanx-300" />
                </div>
              </div>

              <div className="grid grid-cols-3 divide-x divide-white/[0.06] border-b border-white/[0.06]">
                <div className="px-3 py-2.5">
                  <p className="text-[9.5px] uppercase tracking-wider text-slate-500">Sectors today</p>
                  <p className="text-[14px] font-semibold text-white">{record.utilisation}</p>
                </div>
                <div className="px-3 py-2.5">
                  <p className="text-[9.5px] uppercase tracking-wider text-slate-500">Capacity</p>
                  <p className="text-[14px] font-semibold text-white">{record.capacity}</p>
                </div>
                <div className="px-3 py-2.5">
                  <p className="text-[9.5px] uppercase tracking-wider text-slate-500">Next check</p>
                  <p className="text-[11.5px] font-medium text-slate-200">
                    {record.nextMaintenance ? formatDate(record.nextMaintenance) : "—"}
                  </p>
                </div>
              </div>

              <div className="p-4">
                <SectionTitle title="Committed sectors" subtitle="Up to six assignments in the current window" />
                <div className="mt-2.5 space-y-1.5">
                  {record.flights.length ? (
                    record.flights.slice(0, 6).map((flight) => (
                      <div
                        key={flight.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.05] bg-white/[0.015] px-2.5 py-1.5"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-slate-200">{flight.flightNumber}</span>
                          <span className="text-[10px] text-slate-500">{flight.route}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-slate-400">{formatTime(flight.scheduledDeparture)}</span>
                          <StatusBadge status={flight.status} dot={false} />
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="rounded-lg border border-dashed border-white/10 px-2.5 py-4 text-center text-[10.5px] text-slate-500">
                      No sectors assigned in this window.
                    </p>
                  )}
                </div>

                {record.notes ? (
                  <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-rose-400/20 bg-rose-500/[0.05] px-2.5 py-2 text-[10.5px] text-rose-200/80">
                    <Wrench className="mt-px h-3 w-3 shrink-0" /> {record.notes}
                  </p>
                ) : null}

                <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[10px] uppercase tracking-wider text-slate-500">Set status</span>
                  {STATUS_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      disabled={busy === record.id || record.status === option.value}
                      onClick={() => changeStatus(record, option.value)}
                      className={cn(
                        "rounded-md border px-2 py-1 text-[10.5px] font-medium transition disabled:cursor-not-allowed",
                        record.status === option.value
                          ? "border-cyanx-500/40 bg-cyanx-500/10 text-cyanx-300"
                          : "border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200",
                        busy === record.id && "opacity-60",
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}

      <Panel className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 text-cyanx-300" />
          <div>
            <p className="text-[12px] font-medium text-slate-200">Assignment protection</p>
            <p className="text-[10.5px] text-slate-500">
              Aircraft in maintenance cannot be assigned. Overlapping commitments and insufficient capacity are rejected
              server-side, including requests made through the AI assistant.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[10.5px] text-slate-500">
          <Settings2 className="h-3.5 w-3.5" /> {counts.seats.toLocaleString("en-IN")} total seats
        </div>
      </Panel>
    </div>
  );
}
