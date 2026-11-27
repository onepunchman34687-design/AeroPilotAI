import { useMemo, useState } from "react";
import { NavLink } from "react-router-dom";
import { AlertTriangle, BellRing, Check, Clock, RefreshCw, ShieldAlert } from "lucide-react";
import { useApi } from "../hooks/useApi";
import { api } from "../lib/api";
import type { Flight, NotificationItem } from "../lib/types";
import { cn, formatTime, relativeTime } from "../lib/utils";
import {
  Badge,
  Button,
  EmptyState,
  InlineAlert,
  LoadingBlock,
  PageHeader,
  Panel,
  SectionTitle,
  Segmented,
  StatusBadge,
  toast,
} from "../components/ui";

const TYPE_TONE: Record<string, { label: string; className: string }> = {
  DELAY: { label: "Delay", className: "border-amber-400/30 bg-amber-400/10 text-amber-300" },
  CANCELLATION: { label: "Cancellation", className: "border-rose-400/30 bg-rose-400/10 text-rose-300" },
  GATE_CHANGE: { label: "Gate change", className: "border-indigo-400/30 bg-indigo-400/10 text-indigo-300" },
  BOARDING: { label: "Boarding", className: "border-cyanx-500/30 bg-cyanx-500/10 text-cyanx-300" },
  SCHEDULE: { label: "Schedule", className: "border-white/10 bg-white/[0.04] text-slate-300" },
};

const SEVERITY_DOT: Record<string, string> = {
  INFO: "bg-sky-400",
  WARNING: "bg-amber-400",
  CRITICAL: "bg-rose-400",
};

export default function Alerts() {
  const notifications = useApi<{ notifications: NotificationItem[]; unread: number }>("/notifications?limit=100");
  const flights = useApi<{ flights: Flight[] }>("/flights?limit=200");
  const [filter, setFilter] = useState("ALL");

  const items = notifications.data?.notifications ?? [];
  const disruptions = useMemo(
    () => (flights.data?.flights ?? []).filter((flight) => flight.status === "DELAYED" || flight.status === "CANCELLED"),
    [flights.data],
  );

  const filtered = useMemo(() => {
    if (filter === "ALL") return items;
    if (filter === "UNREAD") return items.filter((item) => !item.read);
    return items.filter((item) => item.type === filter);
  }, [items, filter]);

  async function markRead(id: string) {
    await api(`/notifications/${id}/read`, { method: "PATCH" });
    notifications.refetch();
  }

  async function markAll() {
    await api("/notifications/read-all", { method: "POST" });
    toast("All alerts marked as read");
    notifications.refetch();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Disruption management"
        title="Delays & alerts"
        subtitle="Every simulated operational notice raised by the platform, with the affected sectors and their cause."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={notifications.refetch} icon={<RefreshCw className="h-3.5 w-3.5" />}>
              Refresh
            </Button>
            <Button variant="secondary" size="sm" onClick={markAll} icon={<Check className="h-3.5 w-3.5" />}>
              Mark all read
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
            <SectionTitle
              title="Disruption board"
              subtitle="Delayed and cancelled sectors requiring action"
              action={<Badge tone={disruptions.length ? "amber" : "emerald"}>{disruptions.length} sectors</Badge>}
            />
          </div>
          {flights.loading && !flights.data ? (
            <div className="p-4">
              <LoadingBlock label="Loading disruption board…" />
            </div>
          ) : disruptions.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={<ShieldAlert className="h-5 w-5" />}
                title="No disrupted sectors"
                description="Every flight on the board is operating to schedule."
              />
            </div>
          ) : (
            <div className="divide-y divide-white/[0.04]">
              {disruptions.map((flight) => (
                <div key={flight.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[12.5px] font-medium text-white">{flight.flightNumber}</span>
                      <StatusBadge status={flight.status} />
                      {flight.delayMinutes > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[10.5px] text-amber-300">
                          <Clock className="h-3 w-3" /> +{flight.delayMinutes} min
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {flight.departure.code} → {flight.arrival.code} · scheduled {formatTime(flight.scheduledDeparture)} ·{" "}
                      {flight.bookedCount} passengers affected
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-slate-500">{flight.remarks ?? "Reason under review"}</p>
                  </div>
                  <NavLink
                    to="/operations"
                    className="shrink-0 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-slate-300 transition hover:border-cyanx-500/30 hover:text-cyanx-300"
                  >
                    Manage sector
                  </NavLink>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="p-4">
          <SectionTitle title="Alert summary" subtitle="Distribution by notice type" />
          <div className="mt-3 grid grid-cols-2 gap-2">
            {Object.entries(TYPE_TONE).map(([type, meta]) => {
              const count = items.filter((item) => item.type === type).length;
              return (
                <div key={type} className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2">
                  <span className={cn("chip", meta.className)}>{meta.label}</span>
                  <p className="mt-1.5 text-[16px] font-semibold text-white">{count}</p>
                </div>
              );
            })}
            <div className="col-span-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400">Unread alerts</span>
                <span className="text-[13px] font-semibold text-amber-300">{notifications.data?.unread ?? 0}</span>
              </div>
            </div>
          </div>
          <InlineAlert tone="info" className="mt-3">
            Gate changes, cancellations and reschedules raised from the dashboard or by AeroPilot AI appear here and in
            the top-bar alert menu.
          </InlineAlert>
        </Panel>
      </div>

      <Panel className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between">
          <SectionTitle title="Alert centre" subtitle={`${filtered.length} notices shown`} />
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: "ALL", label: "All", count: items.length },
              { value: "UNREAD", label: "Unread", count: notifications.data?.unread ?? 0 },
              { value: "DELAY", label: "Delays" },
              { value: "CANCELLATION", label: "Cancellations" },
              { value: "BOARDING", label: "Boarding" },
              { value: "GATE_CHANGE", label: "Gates" },
            ]}
          />
        </div>

        {notifications.loading && !notifications.data ? (
          <div className="p-4">
            <LoadingBlock label="Loading alerts…" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={<BellRing className="h-5 w-5" />} title="No alerts in this view" />
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {filtered.map((item) => {
              const meta = TYPE_TONE[item.type] ?? TYPE_TONE.SCHEDULE;
              return (
                <button
                  key={item.id}
                  onClick={() => !item.read && markRead(item.id)}
                  className={cn(
                    "flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-white/[0.02]",
                    !item.read && "bg-cyanx-500/[0.025]",
                  )}
                >
                  <span className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", SEVERITY_DOT[item.severity] ?? "bg-slate-400")} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[12px] font-medium text-slate-100">{item.title}</span>
                      <span className={cn("chip", meta.className)}>{meta.label}</span>
                      {!item.read ? <span className="text-[9px] uppercase tracking-wider text-cyanx-300">new</span> : null}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{item.message}</p>
                    <p className="mt-1 flex items-center gap-2 text-[9.5px] text-slate-600">
                      {relativeTime(item.createdAt)}
                      {item.flight ? (
                        <>
                          <span>•</span>
                          <span className="font-mono">{item.flight.flightNumber}</span>
                        </>
                      ) : null}
                    </p>
                  </div>
                  {!item.read ? <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-600" /> : null}
                </button>
              );
            })}
          </div>
        )}
      </Panel>

      <div className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 text-[10.5px] text-slate-500">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300/80" />
        Alerts are generated by the operations platform from simulated schedule changes. They are not real aviation
        notices or passenger communications.
      </div>
    </div>
  );
}
