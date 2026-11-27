import { useMemo, useState } from "react";
import {
  BadgeCheck,
  CheckCheck,
  DoorOpen,
  Plane,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { useApi } from "../hooks/useApi";
import { api, formatApiError } from "../lib/api";
import type { BoardingFlight, Flight, PassengerSummary } from "../lib/types";
import { classLabel, cn, formatTime } from "../lib/utils";
import {
  Badge,
  Button,
  EmptyState,
  InlineAlert,
  LoadingBlock,
  PageHeader,
  Panel,
  ProgressBar,
  SearchInput,
  StatusBadge,
  toast,
} from "../components/ui";

interface ManifestResponse {
  flight: Flight;
  passengers: PassengerSummary[];
  totals: { manifest: number; checkedIn: number; boarded: number };
}

export default function CheckIn() {
  const queue = useApi<{ flights: BoardingFlight[] }>("/boarding-queue");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const flights = queue.data?.flights ?? [];
  const current = flights.find((flight) => flight.id === selectedId) ?? flights[0];
  const manifest = useApi<ManifestResponse>(current ? `/passengers/manifest/${current.id}` : null, [current?.id]);

  const filtered = useMemo(() => {
    const passengers = manifest.data?.passengers ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return passengers;
    return passengers.filter((passenger) =>
      `${passenger.fullName} ${passenger.passengerRef} ${passenger.seatNumber ?? ""}`.toLowerCase().includes(term),
    );
  }, [manifest.data, search]);

  const totals = manifest.data?.totals ?? { manifest: 0, checkedIn: 0, boarded: 0 };

  async function update(passenger: PassengerSummary, kind: "checkin" | "boarding") {
    setBusyId(`${passenger.id}-${kind}`);
    setError(null);
    try {
      if (kind === "checkin") {
        await api(`/passengers/${passenger.id}/checkin`, {
          method: "POST",
          body: JSON.stringify({ checkedIn: passenger.checkInStatus !== "CHECKED_IN" }),
        });
        toast(
          passenger.checkInStatus === "CHECKED_IN"
            ? `${passenger.fullName} check-in reverted`
            : `${passenger.fullName} checked in`,
        );
      } else {
        await api(`/passengers/${passenger.id}/boarding`, {
          method: "POST",
          body: JSON.stringify({ boarded: passenger.boardingStatus !== "BOARDED" }),
        });
        toast(passenger.boardingStatus === "BOARDED" ? "Boarding reversed" : `${passenger.fullName} boarded`);
      }
      manifest.refetch();
      queue.refetch();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Ground operations"
        title="Check-in & boarding"
        subtitle="Work the departure gate: verify check-in, issue boarding passes and track boarding progress per sector."
        actions={
          <Button variant="ghost" size="sm" onClick={queue.refetch} icon={<RefreshCw className="h-3.5 w-3.5" />}>
            Refresh queue
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Flights in queue", value: flights.length, hint: "Departing within the window" },
          { label: "Manifest", value: totals.manifest, hint: "Passengers on selected flight" },
          { label: "Checked in", value: totals.checkedIn, hint: "Boarding passes issued" },
          { label: "Boarded", value: totals.boarded, hint: "On board" },
        ].map((item) => (
          <Panel key={item.label} className="p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-500">{item.label}</p>
            <p className="mt-1.5 text-xl font-semibold tabular-nums text-white">{item.value}</p>
            <p className="mt-1 text-[10.5px] text-slate-500">{item.hint}</p>
          </Panel>
        ))}
      </div>

      {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <Panel className="overflow-hidden">
          <div className="border-b border-white/[0.06] px-4 py-3">
            <h2 className="text-[12.5px] font-semibold text-white">Departure queue</h2>
            <p className="text-[10.5px] text-slate-500">Scheduled and boarding flights</p>
          </div>
          {queue.loading && !queue.data ? (
            <div className="p-3">
              <LoadingBlock label="Loading queue…" />
            </div>
          ) : flights.length === 0 ? (
            <div className="p-3">
              <EmptyState icon={<Plane className="h-5 w-5" />} title="No flights in the queue" />
            </div>
          ) : (
            <div className="max-h-[560px] space-y-1 overflow-y-auto p-2">
              {flights.map((flight) => {
                const active = current?.id === flight.id;
                return (
                  <button
                    key={flight.id}
                    onClick={() => setSelectedId(flight.id)}
                    className={cn(
                      "w-full rounded-lg border px-3 py-2.5 text-left transition",
                      active
                        ? "border-cyanx-500/30 bg-cyanx-500/[0.07]"
                        : "border-transparent hover:border-white/[0.07] hover:bg-white/[0.03]",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[12px] font-medium text-white">{flight.flightNumber}</span>
                      <StatusBadge status={flight.status} dot={false} />
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-slate-400">
                      {flight.departure.code} → {flight.arrival.code} · {formatTime(flight.scheduledDeparture)} · gate{" "}
                      {flight.gate ?? "—"}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <ProgressBar value={flight.boardingPct} tone={flight.boardingPct > 80 ? "emerald" : "cyan"} className="flex-1" />
                      <span className="text-[10px] tabular-nums text-slate-400">{flight.boardingPct}%</span>
                    </div>
                    <p className="mt-1 text-[9.5px] text-slate-500">
                      {flight.checkedIn} checked in · {flight.boarded} boarded · {flight.manifestTotal} manifest
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel className="overflow-hidden">
          {!current ? (
            <div className="p-4">
              <EmptyState icon={<DoorOpen className="h-5 w-5" />} title="Select a flight" description="Pick a sector from the departure queue." />
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-mono text-[14px] font-semibold text-white">{current.flightNumber}</h2>
                    <StatusBadge status={current.status} />
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {current.departure.city} ({current.departure.code}) → {current.arrival.city} ({current.arrival.code}) ·
                    gate {current.gate ?? "TBA"} · {formatTime(current.scheduledDeparture)}
                  </p>
                </div>
                <div className="sm:w-56">
                  <SearchInput value={search} onChange={setSearch} placeholder="Find passenger or seat…" />
                </div>
              </div>

              <div className="grid grid-cols-3 divide-x divide-white/[0.06] border-b border-white/[0.06]">
                {[
                  { label: "Manifest", value: totals.manifest, icon: Users },
                  { label: "Checked in", value: totals.checkedIn, icon: BadgeCheck },
                  { label: "Boarded", value: totals.boarded, icon: CheckCheck },
                ].map((item) => (
                  <div key={item.label} className="flex items-center gap-2.5 px-4 py-3">
                    <item.icon className="h-3.5 w-3.5 text-cyanx-300" />
                    <div>
                      <p className="text-[9.5px] uppercase tracking-wider text-slate-500">{item.label}</p>
                      <p className="text-[15px] font-semibold text-white">{item.value}</p>
                    </div>
                  </div>
                ))}
              </div>

              {manifest.loading && !manifest.data ? (
                <div className="p-4">
                  <LoadingBlock label="Loading manifest…" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={<Search className="h-5 w-5" />}
                    title="No passengers match"
                    description="Try another name, reference or seat."
                  />
                </div>
              ) : (
                <div className="max-h-[520px] overflow-y-auto">
                  <table className="table-base">
                    <thead className="sticky top-0 z-10 bg-ink-900">
                      <tr>
                        <th>Passenger</th>
                        <th>Seat</th>
                        <th>Cabin</th>
                        <th>Check-in</th>
                        <th>Boarding</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((passenger) => (
                        <tr key={passenger.id}>
                          <td>
                            <p className="text-[12px] text-slate-100">{passenger.fullName}</p>
                            <p className="font-mono text-[10px] text-slate-500">{passenger.passengerRef}</p>
                          </td>
                          <td className="font-mono text-[11.5px] text-slate-200">{passenger.seatNumber ?? "—"}</td>
                          <td className="text-[11px] text-slate-400">{classLabel(passenger.travelClass)}</td>
                          <td>
                            <Badge tone={passenger.checkInStatus === "CHECKED_IN" ? "emerald" : "neutral"}>
                              {passenger.checkInStatus === "CHECKED_IN" ? "Checked in" : "Pending"}
                            </Badge>
                          </td>
                          <td>
                            <Badge tone={passenger.boardingStatus === "BOARDED" ? "cyan" : "neutral"}>
                              {passenger.boardingStatus === "BOARDED" ? "Boarded" : "—"}
                            </Badge>
                          </td>
                          <td className="text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant={passenger.checkInStatus === "CHECKED_IN" ? "ghost" : "secondary"}
                                loading={busyId === `${passenger.id}-checkin`}
                                onClick={() => update(passenger, "checkin")}
                              >
                                {passenger.checkInStatus === "CHECKED_IN" ? "Undo" : "Check in"}
                              </Button>
                              <Button
                                size="sm"
                                variant={passenger.boardingStatus === "BOARDED" ? "ghost" : "subtle"}
                                loading={busyId === `${passenger.id}-boarding`}
                                disabled={passenger.checkInStatus !== "CHECKED_IN" && passenger.boardingStatus !== "BOARDED"}
                                onClick={() => update(passenger, "boarding")}
                              >
                                {passenger.boardingStatus === "BOARDED" ? "Unboard" : "Board"}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
