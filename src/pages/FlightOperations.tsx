import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Plane,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { useApi } from "../hooks/useApi";
import { api, formatApiError } from "../lib/api";
import type { Flight, FlightDetail, OptionsData } from "../lib/types";
import {
  cn,
  classLabel,
  flightDuration,
  formatTime,
  inputDateTime,
  statusMeta,
} from "../lib/utils";
import { useAuth } from "../context/AuthContext";
import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  Field,
  IconButton,
  InlineAlert,
  KeyValue,
  LoadingBlock,
  PageHeader,
  Panel,
  ProgressBar,
  SearchInput,
  Segmented,
  Select,
  StatusBadge,
  TextInput,
  toast,
} from "../components/ui";

const STATUS_FILTERS = ["ALL", "BOARDING", "IN_AIR", "DELAYED", "DEPARTED", "SCHEDULED", "LANDED", "CANCELLED"];

export default function FlightOperations() {
  const { isAdmin, user } = useAuth();
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data, loading, error, refetch } = useApi<{ flights: Flight[] }>("/flights?limit=200");
  const options = useApi<OptionsData>("/flights/options");
  const flights = data?.flights ?? [];

  const counts = useMemo(() => {
    const map: Record<string, number> = { ALL: flights.length };
    for (const flight of flights) map[flight.status] = (map[flight.status] ?? 0) + 1;
    return map;
  }, [flights]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return flights.filter((flight) => {
      const matchesStatus = status === "ALL" || flight.status === status;
      const haystack = `${flight.flightNumber} ${flight.departure.code} ${flight.arrival.code} ${flight.departure.city} ${flight.arrival.city} ${flight.gate ?? ""}`.toLowerCase();
      return matchesStatus && (!term || haystack.includes(term));
    });
  }, [flights, status, search]);

  const selected = flights.find((flight) => flight.id === selectedId) ?? null;
  const airborne = counts.IN_AIR ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Live operations"
        title="Flight operations board"
        subtitle="Monitor every sector, change operational status, reassign gates and aircraft, or reschedule a departure."
        actions={
          <>
            <Badge tone="emerald" className="gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {airborne} airborne
            </Badge>
            <Button variant="ghost" size="sm" onClick={refetch} icon={<RefreshCw className="h-3.5 w-3.5" />}>
              Refresh
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total sectors", value: flights.length, hint: "Today's schedule" },
          { label: "In air", value: airborne, hint: "Simulated airspace" },
          { label: "Boarding", value: counts.BOARDING ?? 0, hint: "At the gate" },
          { label: "Disrupted", value: (counts.DELAYED ?? 0) + (counts.CANCELLED ?? 0), hint: "Delayed or cancelled" },
        ].map((item) => (
          <Panel key={item.label} className="p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-500">{item.label}</p>
            <p className="mt-1.5 text-xl font-semibold tabular-nums text-white">{item.value}</p>
            <p className="mt-1 text-[10.5px] text-slate-500">{item.hint}</p>
          </Panel>
        ))}
      </div>

      <Panel className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 lg:flex-row lg:items-center lg:justify-between">
          <Segmented
            value={status}
            onChange={setStatus}
            options={STATUS_FILTERS.map((value) => ({
              value,
              label: value === "ALL" ? "All" : statusMeta(value).label,
              count: counts[value] ?? 0,
            }))}
          />
          <div className="lg:w-72">
            <SearchInput value={search} onChange={setSearch} placeholder="Flight, airport, gate…" />
          </div>
        </div>

        {loading && !data ? (
          <div className="p-4">
            <LoadingBlock label="Loading the movement board…" />
          </div>
        ) : error ? (
          <div className="p-4">
            <InlineAlert tone="error">{error}</InlineAlert>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title="No flights match this filter"
              description="Clear the search or pick another status to see the movement board."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Flight</th>
                  <th>Scheduled</th>
                  <th>Route</th>
                  <th>Gate / terminal</th>
                  <th>Aircraft</th>
                  <th>Occupancy</th>
                  <th>Status</th>
                  <th className="text-right">Control</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((flight) => (
                  <tr key={flight.id} className="cursor-pointer" onClick={() => setSelectedId(flight.id)}>
                    <td>
                      <p className="font-mono text-[12px] font-medium text-white">{flight.flightNumber}</p>
                      <p className="text-[10px] text-slate-500">{flight.airline}</p>
                    </td>
                    <td>
                      <p className="font-mono text-[12px] text-slate-200">{formatTime(flight.scheduledDeparture)}</p>
                      <p className="text-[10px] text-slate-500">
                        {flight.delayMinutes > 0 ? (
                          <span className="text-amber-300">+{flight.delayMinutes} min</span>
                        ) : (
                          "on schedule"
                        )}
                      </p>
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[12px] text-slate-100">{flight.departure.code}</span>
                        <ArrowRight className="h-3 w-3 text-slate-600" />
                        <span className="font-mono text-[12px] text-slate-100">{flight.arrival.code}</span>
                      </div>
                      <p className="text-[10px] text-slate-500">{flightDuration(flight.scheduledDeparture, flight.scheduledArrival)} block</p>
                    </td>
                    <td>
                      <p className="font-mono text-[12px] text-slate-200">{flight.gate ?? "—"}</p>
                      <p className="text-[10px] text-slate-500">{flight.terminal ?? "Unassigned"}</p>
                    </td>
                    <td>
                      <p className="font-mono text-[11.5px] text-slate-300">{flight.aircraft ?? "—"}</p>
                      <p className="text-[10px] text-slate-500">{flight.aircraftModel ?? "No aircraft"}</p>
                    </td>
                    <td className="min-w-[110px]">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={flight.occupancyPct} className="w-16" tone={flight.occupancyPct > 92 ? "amber" : "cyan"} />
                        <span className="text-[11px] tabular-nums text-slate-400">{flight.occupancyPct}%</span>
                      </div>
                      <p className="mt-1 text-[10px] text-slate-500">
                        {flight.bookedCount}/{flight.capacity}
                      </p>
                    </td>
                    <td>
                      <StatusBadge status={flight.status} />
                    </td>
                    <td className="text-right">
                      <Button size="sm" variant="secondary" onClick={() => setSelectedId(flight.id)}>
                        Manage
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-2.5 text-[10.5px] text-slate-500">
          <span>
            Showing {filtered.length} of {flights.length} sectors
          </span>
          <span className="hidden items-center gap-1.5 sm:flex">
            <Clock className="h-3 w-3" /> Times in airport local time (IST)
          </span>
        </div>
      </Panel>

      <FlightControlDrawer
        flight={selected}
        options={options.data}
        isAdmin={isAdmin}
        role={user?.role ?? "OPS"}
        onClose={() => setSelectedId(null)}
        onChanged={refetch}
      />
    </div>
  );
}

function FlightControlDrawer({
  flight,
  options,
  isAdmin,
  role,
  onClose,
  onChanged,
}: {
  flight: Flight | null;
  options: OptionsData | null;
  isAdmin: boolean;
  role: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const detail = useApi<FlightDetail>(flight ? `/flights/${flight.id}` : null);
  const [status, setStatus] = useState("SCHEDULED");
  const [reason, setReason] = useState("");
  const [gateCode, setGateCode] = useState("");
  const [registration, setRegistration] = useState("");
  const [departure, setDeparture] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Re-seed local form state whenever a different flight is opened.
  useEffect(() => {
    if (!flight) return;
    setStatus(flight.status);
    setGateCode(flight.gate ?? "");
    setRegistration(flight.aircraft ?? "");
    setDeparture(inputDateTime(flight.scheduledDeparture));
    setReason("");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight?.id]);

  async function run(label: string, action: () => Promise<unknown>, success: string) {
    setBusy(label);
    setError(null);
    try {
      await action();
      toast(success);
      onChanged();
      detail.refetch();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(null);
    }
  }

  const manifest = detail.data?.passengers ?? [];
  const flightData = detail.data?.flight ?? flight;

  return (
    <Drawer
      open={Boolean(flight)}
      onClose={onClose}
      title={flight ? `${flight.flightNumber} · ${flight.departure.code} → ${flight.arrival.code}` : "Flight"}
      subtitle={
        flight ? (
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={flight.status} />
            <span>{flight.airline}</span>
            <span className="text-slate-600">•</span>
            <span>{formatTime(flight.scheduledDeparture)} departure</span>
          </div>
        ) : null
      }
    >
      {!flight ? null : (
        <div className="space-y-5">
          {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}

          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "Scheduled dep", value: formatTime(flightData?.scheduledDeparture) },
              { label: "Actual dep", value: flightData?.actualDeparture ? formatTime(flightData.actualDeparture) : "—" },
              { label: "Scheduled arr", value: formatTime(flightData?.scheduledArrival) },
              { label: "Actual arr", value: flightData?.actualArrival ? formatTime(flightData.actualArrival) : "—" },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <p className="text-[9.5px] uppercase tracking-wider text-slate-500">{item.label}</p>
                <p className="mt-0.5 font-mono text-[13px] text-slate-100">{item.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 text-center">
              <p className="text-[9.5px] uppercase tracking-wider text-slate-500">Booked</p>
              <p className="mt-0.5 text-[15px] font-semibold text-white">{flight.bookedCount}</p>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 text-center">
              <p className="text-[9.5px] uppercase tracking-wider text-slate-500">Capacity</p>
              <p className="mt-0.5 text-[15px] font-semibold text-white">{flight.capacity}</p>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 text-center">
              <p className="text-[9.5px] uppercase tracking-wider text-slate-500">Load</p>
              <p className="mt-0.5 text-[15px] font-semibold text-cyanx-300">{flight.occupancyPct}%</p>
            </div>
          </div>

          <div>
            <KeyValue label="Gate" value={flight.gate ?? "Unassigned"} />
            <KeyValue label="Terminal" value={flight.terminal ?? "—"} />
            <KeyValue label="Aircraft" value={flight.aircraft ? `${flight.aircraft} · ${flight.aircraftModel}` : "Unassigned"} />
            <KeyValue label="Delay" value={flight.delayMinutes > 0 ? `${flight.delayMinutes} minutes` : "None"} />
            <KeyValue label="Remarks" value={flight.remarks ?? "—"} />
          </div>

          <section className="space-y-2 rounded-xl border border-white/[0.07] bg-white/[0.015] p-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
              <h3 className="text-[12px] font-semibold text-white">Operational status</h3>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Select value={status} onChange={(event) => setStatus(event.target.value)}>
                {["SCHEDULED", "BOARDING", "DEPARTED", "IN_AIR", "LANDED", "DELAYED", "CANCELLED"].map((value) => (
                  <option key={value} value={value}>
                    {value.replaceAll("_", " ")}
                  </option>
                ))}
              </Select>
              <TextInput
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Reason (optional)"
              />
            </div>
            <Button
              size="sm"
              variant="primary"
              className="w-full"
              loading={busy === "status"}
              disabled={status === flight.status && !reason}
              onClick={() =>
                run(
                  "status",
                  () =>
                    api(`/flights/${flight.id}/status`, {
                      method: "PATCH",
                      body: JSON.stringify({ status, reason: reason || undefined }),
                    }),
                  `${flight.flightNumber} set to ${status.toLowerCase()}`,
                )
              }
            >
              Apply status change
            </Button>
            {role !== "ADMIN" ? (
              <p className="text-[9.5px] text-slate-500">
                Operations staff can change status; cancellations require administrator approval.
              </p>
            ) : null}
          </section>

          <section className="space-y-2 rounded-xl border border-white/[0.07] bg-white/[0.015] p-3">
            <h3 className="text-[12px] font-semibold text-white">Gate assignment</h3>
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Select value={gateCode} onChange={(event) => setGateCode(event.target.value)}>
                <option value="">Select a gate…</option>
                {(options?.gates ?? [])
                  .filter((gate) => gate.terminal.airport.code === flight.departure.code)
                  .map((gate) => (
                    <option key={gate.id} value={gate.code}>
                      {gate.code} · {gate.terminal.name} {gate.status === "MAINTENANCE" ? "(closed)" : ""}
                    </option>
                  ))}
              </Select>
              <Button
                size="sm"
                variant="secondary"
                loading={busy === "gate"}
                disabled={!gateCode || gateCode === flight.gate}
                onClick={() =>
                  run(
                    "gate",
                    () => api(`/flights/${flight.id}/gate`, { method: "POST", body: JSON.stringify({ gateCode }) }),
                    `Gate ${gateCode} assigned to ${flight.flightNumber}`,
                  )
                }
              >
                Assign
              </Button>
            </div>
            <p className="text-[9.5px] text-slate-500">
              Conflicts are blocked within the 30-minute turn-around buffer.
            </p>
          </section>

          {isAdmin ? (
            <>
              <section className="space-y-2 rounded-xl border border-white/[0.07] bg-white/[0.015] p-3">
                <h3 className="text-[12px] font-semibold text-white">Aircraft assignment</h3>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <Select value={registration} onChange={(event) => setRegistration(event.target.value)}>
                    <option value="">Select an aircraft…</option>
                    {(options?.aircraft ?? []).map((aircraft) => (
                      <option key={aircraft.id} value={aircraft.registration}>
                        {aircraft.registration} · {aircraft.model} ({aircraft.capacity}) {aircraft.status !== "AVAILABLE" ? `· ${aircraft.status}` : ""}
                      </option>
                    ))}
                  </Select>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={busy === "aircraft"}
                    disabled={!registration || registration === flight.aircraft}
                    onClick={() =>
                      run(
                        "aircraft",
                        () =>
                          api(`/flights/${flight.id}/aircraft`, {
                            method: "POST",
                            body: JSON.stringify({ registration }),
                          }),
                        `${registration} assigned to ${flight.flightNumber}`,
                      )
                    }
                  >
                    Assign
                  </Button>
                </div>
              </section>

              <section className="space-y-2 rounded-xl border border-white/[0.07] bg-white/[0.015] p-3">
                <h3 className="text-[12px] font-semibold text-white">Reschedule departure</h3>
                <Field label="New departure">
                  <TextInput
                    type="datetime-local"
                    value={departure}
                    onChange={(event) => setDeparture(event.target.value)}
                  />
                </Field>
                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  loading={busy === "reschedule"}
                  disabled={!departure || departure === inputDateTime(flight.scheduledDeparture)}
                  onClick={() =>
                    run(
                      "reschedule",
                      () =>
                        api(`/flights/${flight.id}/reschedule`, {
                          method: "POST",
                          body: JSON.stringify({
                            scheduledDeparture: new Date(departure).toISOString(),
                            reason: reason || "Rescheduled by operations control",
                          }),
                        }),
                      `${flight.flightNumber} rescheduled`,
                    )
                  }
                >
                  Reschedule flight
                </Button>
              </section>
            </>
          ) : (
            <InlineAlert tone="info">
              Rescheduling and aircraft swaps require an administrator role. Ask an admin or use AeroPilot AI with an
              admin account.
            </InlineAlert>
          )}

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
                <Users className="h-3.5 w-3.5 text-slate-400" /> Manifest preview
              </h3>
              <Badge tone="neutral">{manifest.length} passengers</Badge>
            </div>
            {detail.loading && !detail.data ? (
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <Plane className="h-3.5 w-3.5 animate-pulse" /> Loading manifest…
              </div>
            ) : manifest.length ? (
              <div className="max-h-72 overflow-y-auto rounded-lg border border-white/[0.06]">
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 bg-ink-900">
                    <tr className="text-[9.5px] uppercase tracking-wider text-slate-500">
                      <th className="px-2.5 py-2">Passenger</th>
                      <th className="px-2.5 py-2">Seat</th>
                      <th className="px-2.5 py-2">Cabin</th>
                      <th className="px-2.5 py-2">Check-in</th>
                    </tr>
                  </thead>
                  <tbody>
                    {manifest.slice(0, 40).map((passenger) => (
                      <tr key={passenger.id} className="border-t border-white/[0.04]">
                        <td className="px-2.5 py-1.5">
                          <p className="text-slate-200">{passenger.fullName}</p>
                          <p className="font-mono text-[9.5px] text-slate-500">{passenger.passengerRef}</p>
                        </td>
                        <td className="px-2.5 py-1.5 font-mono text-slate-300">{passenger.seatNumber ?? "—"}</td>
                        <td className="px-2.5 py-1.5 text-slate-400">{classLabel(passenger.travelClass)}</td>
                        <td className="px-2.5 py-1.5">
                          <span
                            className={cn(
                              "text-[10px]",
                              passenger.checkInStatus === "CHECKED_IN" ? "text-emerald-300" : "text-slate-500",
                            )}
                          >
                            {passenger.checkInStatus === "CHECKED_IN" ? "Checked in" : "Pending"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-white/10 py-6 text-center text-[11px] text-slate-500">
                No passengers on this manifest.
              </p>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}
