import { useEffect, useState } from "react";
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Plane,
  RefreshCw,
  Search,
  Ticket,
  UserRound,
  Users,
} from "lucide-react";
import { useApi } from "../hooks/useApi";
import { api, formatApiError } from "../lib/api";
import type { Flight, PassengerDetail, PassengerSummary } from "../lib/types";
import {
  classLabel,
  cn,
  formatDate,
  formatDateTime,
  formatTime,
  initials,
} from "../lib/utils";
import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  Field,
  InlineAlert,
  KeyValue,
  LoadingBlock,
  PageHeader,
  Panel,
  SearchInput,
  Select,
  StatusBadge,
  TextInput,
  toast,
} from "../components/ui";

const PAGE_SIZE = 25;

export default function Passengers() {
  const [search, setSearch] = useState("");
  const [flightId, setFlightId] = useState("");
  const [checkInStatus, setCheckInStatus] = useState("ALL");
  const [travelClass, setTravelClass] = useState("ALL");
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const flights = useApi<{ flights: Flight[] }>("/flights?limit=200");
  const query = new URLSearchParams();
  if (search.trim()) query.set("search", search.trim());
  if (flightId) query.set("flightId", flightId);
  if (checkInStatus !== "ALL") query.set("checkInStatus", checkInStatus);
  if (travelClass !== "ALL") query.set("travelClass", travelClass);
  query.set("limit", String(PAGE_SIZE));
  query.set("offset", String(page * PAGE_SIZE));

  const { data, loading, error, refetch } = useApi<{ total: number; passengers: PassengerSummary[] }>(
    `/passengers?${query.toString()}`,
    [search, flightId, checkInStatus, travelClass, page],
  );

  useEffect(() => {
    setPage(0);
  }, [search, flightId, checkInStatus, travelClass]);

  const passengers = data?.passengers ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Passenger services"
        title="Passenger management"
        subtitle="Search manifests, view passenger profiles, assign seats and control check-in and boarding state."
        actions={
          <Button variant="ghost" size="sm" onClick={refetch} icon={<RefreshCw className="h-3.5 w-3.5" />}>
            Refresh
          </Button>
        }
      />

      <Panel className="overflow-hidden">
        <div className="flex flex-col gap-2.5 border-b border-white/[0.06] p-4 xl:flex-row xl:items-center">
          <div className="xl:w-72">
            <SearchInput value={search} onChange={setSearch} placeholder="Name, reference, seat or email…" />
          </div>
          <Select value={flightId} onChange={(event) => setFlightId(event.target.value)} className="xl:w-52">
            <option value="">All flights</option>
            {(flights.data?.flights ?? []).map((flight) => (
              <option key={flight.id} value={flight.id}>
                {flight.flightNumber} · {flight.departure.code}–{flight.arrival.code}
              </option>
            ))}
          </Select>
          <Select value={checkInStatus} onChange={(event) => setCheckInStatus(event.target.value)} className="xl:w-44">
            <option value="ALL">All check-in states</option>
            <option value="CHECKED_IN">Checked in</option>
            <option value="NOT_CHECKED_IN">Not checked in</option>
          </Select>
          <Select value={travelClass} onChange={(event) => setTravelClass(event.target.value)} className="xl:w-36">
            <option value="ALL">All cabins</option>
            <option value="ECONOMY">Economy</option>
            <option value="PREMIUM">Premium</option>
            <option value="BUSINESS">Business</option>
          </Select>
          <div className="flex shrink-0 items-center gap-2 whitespace-nowrap text-[11px] text-slate-500 xl:ml-auto">
            <Users className="h-3.5 w-3.5" />
            {total.toLocaleString("en-IN")} passenger records
          </div>
        </div>

        {loading && !data ? (
          <div className="p-4">
            <LoadingBlock label="Loading passenger manifests…" />
          </div>
        ) : error ? (
          <div className="p-4">
            <InlineAlert tone="error">{error}</InlineAlert>
          </div>
        ) : passengers.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title="No passengers found"
              description="Try a different search term, flight or check-in filter."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Passenger</th>
                    <th>Flight</th>
                    <th>Seat</th>
                    <th>Cabin</th>
                    <th>Check-in</th>
                    <th>Boarding</th>
                    <th className="text-right">Profile</th>
                  </tr>
                </thead>
                <tbody>
                  {passengers.map((passenger) => (
                    <tr key={passenger.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-[10px] font-semibold text-slate-300">
                            {initials(passenger.fullName)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[12.5px] font-medium text-slate-100">{passenger.fullName}</p>
                            <p className="font-mono text-[10px] text-slate-500">{passenger.passengerRef}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <p className="font-mono text-[12px] text-slate-200">{passenger.flightNumber}</p>
                        {passenger.flightStatus ? <StatusBadge status={passenger.flightStatus} /> : null}
                      </td>
                      <td>
                        <span className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[11px] text-slate-200">
                          {passenger.seatNumber ?? "—"}
                        </span>
                      </td>
                      <td className="text-[11.5px] text-slate-300">{classLabel(passenger.travelClass)}</td>
                      <td>
                        <span
                          className={cn(
                            "chip",
                            passenger.checkInStatus === "CHECKED_IN"
                              ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300"
                              : "border-white/10 bg-white/[0.03] text-slate-400",
                          )}
                        >
                          {passenger.checkInStatus === "CHECKED_IN" ? "Checked in" : "Pending"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={cn(
                            "chip",
                            passenger.boardingStatus === "BOARDED"
                              ? "border-cyanx-500/30 bg-cyanx-500/10 text-cyanx-300"
                              : "border-white/10 bg-white/[0.03] text-slate-400",
                          )}
                        >
                          {passenger.boardingStatus === "BOARDED" ? "Boarded" : "Not boarded"}
                        </span>
                      </td>
                      <td className="text-right">
                        <Button size="sm" variant="secondary" onClick={() => setSelectedId(passenger.id)}>
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5 text-[10.5px] text-slate-500">
              <span>
                Page {page + 1} of {pages} · showing {passengers.length} of {total}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={page === 0}
                  onClick={() => setPage((value) => Math.max(0, value - 1))}
                  icon={<ChevronLeft className="h-3.5 w-3.5" />}
                >
                  Prev
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={page + 1 >= pages}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Panel>

      <PassengerDrawer
        passengerId={selectedId}
        onClose={() => setSelectedId(null)}
        onChanged={() => refetch()}
      />
    </div>
  );
}

function PassengerDrawer({
  passengerId,
  onClose,
  onChanged,
}: {
  passengerId: string | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const detail = useApi<{ passenger: PassengerDetail }>(passengerId ? `/passengers/${passengerId}` : null);
  const [seat, setSeat] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const passenger = detail.data?.passenger;
  const [seededFor, setSeededFor] = useState<string | null>(null);

  useEffect(() => {
    if (!passenger) return;
    if (seededFor !== passenger.id) {
      setSeededFor(passenger.id);
      setSeat(passenger.seatNumber ?? "");
      setError(null);
    }
  }, [passenger, seededFor]);

  async function action(label: string, run: () => Promise<unknown>, message: string) {
    setBusy(label);
    setError(null);
    try {
      await run();
      toast(message);
      detail.refetch();
      onChanged();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Drawer
      open={Boolean(passengerId)}
      onClose={onClose}
      title={passenger?.fullName ?? "Passenger"}
      subtitle={
        passenger ? (
          <div className="flex items-center gap-2">
            <span className="font-mono">{passenger.passengerRef}</span>
            <span className="text-slate-600">•</span>
            <span>{classLabel(passenger.travelClass)}</span>
            {passenger.frequentFlyerTier ? <Badge tone="amber">{passenger.frequentFlyerTier}</Badge> : null}
          </div>
        ) : null
      }
    >
      {detail.loading && !passenger ? (
        <LoadingBlock label="Loading passenger profile…" />
      ) : !passenger ? (
        <InlineAlert tone="error">{detail.error ?? "Passenger not found"}</InlineAlert>
      ) : (
        <div className="space-y-5">
          {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}

          <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-cyanx-500/25 to-indigo-500/20 text-[13px] font-semibold text-cyanx-300">
              {initials(passenger.fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-white">{passenger.fullName}</p>
              <p className="truncate text-[10.5px] text-slate-500">
                {passenger.email} · {passenger.phone}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-[15px] font-semibold text-white">{passenger.seatNumber ?? "—"}</p>
              <p className="text-[9.5px] uppercase tracking-wider text-slate-500">seat</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <span
              className={cn(
                "chip",
                passenger.checkInStatus === "CHECKED_IN"
                  ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300"
                  : "border-white/10 bg-white/[0.03] text-slate-400",
              )}
            >
              {passenger.checkInStatus === "CHECKED_IN" ? "Checked in" : "Not checked in"}
            </span>
            <span
              className={cn(
                "chip",
                passenger.boardingStatus === "BOARDED"
                  ? "border-cyanx-500/30 bg-cyanx-500/10 text-cyanx-300"
                  : "border-white/10 bg-white/[0.03] text-slate-400",
              )}
            >
              {passenger.boardingStatus === "BOARDED" ? "Boarded" : "Not boarded"}
            </span>
            {passenger.specialAssistance ? <Badge tone="amber">{passenger.specialAssistance}</Badge> : null}
          </div>

          <section>
            <h3 className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-white">
              <Plane className="h-3.5 w-3.5 text-slate-400" /> Flight
            </h3>
            <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[12px] text-white">{passenger.flight.flightNumber}</p>
                  <p className="text-[10.5px] text-slate-400">
                    {passenger.flight.departureAirport.city} ({passenger.flight.departureAirport.code}) →{" "}
                    {passenger.flight.arrivalAirport.city} ({passenger.flight.arrivalAirport.code})
                  </p>
                </div>
                <StatusBadge status={passenger.flight.status} />
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <p className="text-slate-500">Scheduled departure</p>
                  <p className="font-mono text-slate-200">
                    {formatTime(passenger.flight.scheduledDeparture)} · {formatDate(passenger.flight.scheduledDeparture)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Gate / terminal</p>
                  <p className="text-slate-200">
                    {passenger.flight.gate?.code ?? "—"} · {passenger.flight.gate?.terminal.name ?? "—"}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section>
            <h3 className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-white">
              <Ticket className="h-3.5 w-3.5 text-slate-400" /> Booking
            </h3>
            <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-1">
              <KeyValue label="Booking reference" value={<span className="font-mono">{passenger.reservation?.bookingRef ?? "—"}</span>} />
              <KeyValue label="Reservation status" value={passenger.reservation?.status ?? "—"} />
              <KeyValue label="Fare" value={passenger.reservation ? `₹${passenger.reservation.fare.toLocaleString("en-IN")}` : "—"} />
              <KeyValue label="Channel" value={passenger.reservation?.channel ?? "—"} />
              <KeyValue label="Boarding pass" value={<span className="font-mono text-[10px]">{passenger.checkIn?.boardingPass ?? "Not issued"}</span>} />
              <KeyValue
                label="Checked in at"
                value={passenger.checkIn ? formatDateTime(passenger.checkIn.checkedInAt) : "—"}
              />
            </div>
          </section>

          <section className="space-y-2.5 rounded-xl border border-white/[0.07] bg-white/[0.015] p-3">
            <h3 className="text-[12px] font-semibold text-white">Seat assignment</h3>
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <TextInput
                value={seat}
                onChange={(event) => setSeat(event.target.value.toUpperCase())}
                placeholder="e.g. 12C"
                maxLength={6}
              />
              <Button
                size="sm"
                variant="secondary"
                loading={busy === "seat"}
                disabled={seat === (passenger.seatNumber ?? "")}
                onClick={() =>
                  action(
                    "seat",
                    () => api(`/passengers/${passenger.id}`, { method: "PATCH", body: JSON.stringify({ seatNumber: seat || null }) }),
                    `Seat ${seat || "cleared"} assigned`,
                  )
                }
              >
                Save seat
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                size="sm"
                variant={passenger.checkInStatus === "CHECKED_IN" ? "secondary" : "primary"}
                loading={busy === "checkin"}
                icon={<BadgeCheck className="h-3.5 w-3.5" />}
                onClick={() =>
                  action(
                    "checkin",
                    () =>
                      api(`/passengers/${passenger.id}/checkin`, {
                        method: "POST",
                        body: JSON.stringify({ checkedIn: passenger.checkInStatus !== "CHECKED_IN" }),
                      }),
                    passenger.checkInStatus === "CHECKED_IN" ? "Check-in reverted" : "Passenger checked in",
                  )
                }
              >
                {passenger.checkInStatus === "CHECKED_IN" ? "Revert check-in" : "Check in"}
              </Button>
              <Button
                size="sm"
                variant={passenger.boardingStatus === "BOARDED" ? "secondary" : "subtle"}
                loading={busy === "board"}
                disabled={passenger.checkInStatus !== "CHECKED_IN" && passenger.boardingStatus !== "BOARDED"}
                onClick={() =>
                  action(
                    "board",
                    () =>
                      api(`/passengers/${passenger.id}/boarding`, {
                        method: "POST",
                        body: JSON.stringify({ boarded: passenger.boardingStatus !== "BOARDED" }),
                      }),
                    passenger.boardingStatus === "BOARDED" ? "Boarding status cleared" : "Passenger boarded",
                  )
                }
              >
                {passenger.boardingStatus === "BOARDED" ? "Unboard" : "Mark boarded"}
              </Button>
            </div>
            {passenger.checkInStatus !== "CHECKED_IN" ? (
              <p className="flex items-center gap-1.5 text-[10px] text-slate-500">
                <UserRound className="h-3 w-3" /> Check-in is required before boarding.
              </p>
            ) : null}
          </section>

          <p className="text-[10px] leading-relaxed text-slate-600">
            Contact details are fictional demo values. They are available to ground staff here but are never exposed to
            the AI assistant.
          </p>
        </div>
      )}
    </Drawer>
  );
}
