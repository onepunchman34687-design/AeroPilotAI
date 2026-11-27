import { useEffect, useState } from "react";
import { Ban, Plus, RefreshCw, Search, Ticket } from "lucide-react";
import { useApi } from "../hooks/useApi";
import { api, formatApiError } from "../lib/api";
import type { Flight, ReservationRecord } from "../lib/types";
import { classLabel, cn, formatDate, formatDateTime, formatTime } from "../lib/utils";
import { useAuth } from "../context/AuthContext";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  InlineAlert,
  LoadingBlock,
  Modal,
  PageHeader,
  Panel,
  SearchInput,
  Select,
  StatusBadge,
  TextInput,
  toast,
} from "../components/ui";

export default function Reservations() {
  const { isAdmin } = useAuth();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [cancelling, setCancelling] = useState<ReservationRecord | null>(null);

  const query = new URLSearchParams();
  if (search.trim()) query.set("search", search.trim());
  if (status !== "ALL") query.set("status", status);
  query.set("limit", "100");

  const { data, loading, error, refetch } = useApi<{ reservations: ReservationRecord[] }>(
    `/reservations?${query.toString()}`,
    [search, status],
  );
  const flights = useApi<{ flights: Flight[] }>("/flights?limit=200");
  const reservations = data?.reservations ?? [];
  const revenue = reservations
    .filter((reservation) => reservation.status === "CONFIRMED")
    .reduce((sum, reservation) => sum + reservation.fare, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Commercial"
        title="Reservations"
        subtitle="Every booking is tied to a flight and a passenger record, with seat allocation handled at creation."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={refetch} icon={<RefreshCw className="h-3.5 w-3.5" />}>
              Refresh
            </Button>
            <Button variant="primary" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setCreateOpen(true)}>
              New booking
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Bookings shown", value: reservations.length, hint: "Latest reservations" },
          {
            label: "Confirmed",
            value: reservations.filter((r) => r.status === "CONFIRMED").length,
            hint: "Active bookings",
          },
          {
            label: "Cancelled",
            value: reservations.filter((r) => r.status === "CANCELLED").length,
            hint: "Released seats",
          },
          { label: "Fare value", value: `₹${Math.round(revenue / 1000)}k`, hint: "Confirmed bookings shown" },
        ].map((item) => (
          <Panel key={item.label} className="p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-500">{item.label}</p>
            <p className="mt-1.5 text-xl font-semibold tabular-nums text-white">{item.value}</p>
            <p className="mt-1 text-[10.5px] text-slate-500">{item.hint}</p>
          </Panel>
        ))}
      </div>

      <Panel className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 sm:flex-row sm:items-center">
          <div className="sm:w-80">
            <SearchInput value={search} onChange={setSearch} placeholder="Booking ref, passenger or flight…" />
          </div>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} className="sm:w-40">
            <option value="ALL">All statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="CANCELLED">Cancelled</option>
          </Select>
          <div className="flex items-center gap-2 text-[11px] text-slate-500 sm:ml-auto">
            <Ticket className="h-3.5 w-3.5" /> {reservations.length} reservations
          </div>
        </div>

        {loading && !data ? (
          <div className="p-4">
            <LoadingBlock label="Loading reservations…" />
          </div>
        ) : error ? (
          <div className="p-4">
            <InlineAlert tone="error">{error}</InlineAlert>
          </div>
        ) : reservations.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title="No reservations found"
              description="Adjust the filters or create a new booking."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Booking</th>
                  <th>Passenger</th>
                  <th>Flight</th>
                  <th>Seat / cabin</th>
                  <th>Fare</th>
                  <th>Created</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {reservations.map((reservation) => (
                  <tr key={reservation.id}>
                    <td>
                      <p className="font-mono text-[11.5px] text-white">{reservation.bookingRef}</p>
                      <p className="text-[10px] text-slate-500">{reservation.channel.toLowerCase()}</p>
                    </td>
                    <td>
                      <p className="text-[12px] text-slate-200">{reservation.passenger.fullName}</p>
                      <p className="font-mono text-[10px] text-slate-500">{reservation.passenger.passengerRef}</p>
                    </td>
                    <td>
                      <p className="font-mono text-[11.5px] text-slate-200">{reservation.flight.flightNumber}</p>
                      <p className="text-[10px] text-slate-500">
                        {reservation.flight.route} · {formatTime(reservation.flight.scheduledDeparture)}
                      </p>
                    </td>
                    <td>
                      <p className="font-mono text-[11.5px] text-slate-200">{reservation.passenger.seatNumber ?? "—"}</p>
                      <p className="text-[10px] text-slate-500">{classLabel(reservation.passenger.travelClass)}</p>
                    </td>
                    <td className="text-[12px] tabular-nums text-slate-200">
                      ₹{reservation.fare.toLocaleString("en-IN")}
                    </td>
                    <td className="text-[10.5px] text-slate-400">{formatDateTime(reservation.createdAt)}</td>
                    <td>
                      <div className="flex flex-col gap-1">
                        <Badge tone={reservation.status === "CONFIRMED" ? "emerald" : "neutral"}>
                          {reservation.status.toLowerCase()}
                        </Badge>
                        <StatusBadge status={reservation.flight.status} dot={false} />
                      </div>
                    </td>
                    <td className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-300 hover:bg-rose-500/10"
                        icon={<Ban className="h-3 w-3" />}
                        disabled={reservation.status === "CANCELLED"}
                        onClick={() => setCancelling(reservation)}
                      >
                        Cancel
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <CreateBookingModal
        open={createOpen}
        flights={flights.data?.flights ?? []}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false);
          refetch();
          flights.refetch();
        }}
      />

      <CancelBookingModal
        reservation={cancelling}
        isAdmin={isAdmin}
        onClose={() => setCancelling(null)}
        onDone={() => {
          setCancelling(null);
          refetch();
        }}
      />
    </div>
  );
}

function CreateBookingModal({
  open,
  flights,
  onClose,
  onCreated,
}: {
  open: boolean;
  flights: Flight[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({
    flightId: "",
    fullName: "",
    email: "",
    phone: "",
    seatNumber: "",
    travelClass: "ECONOMY",
    channel: "WEB",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setForm({
      flightId: "",
      fullName: "",
      email: "",
      phone: "",
      seatNumber: "",
      travelClass: "ECONOMY",
      channel: "WEB",
    });
  }, [open]);

  const selected = flights.find((flight) => flight.id === form.flightId);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api("/reservations", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          seatNumber: form.seatNumber.trim() || undefined,
        }),
      });
      toast("Reservation created and seat allocated");
      onCreated();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create a reservation"
      description="Seat is auto-allocated when left blank. Contact details must be fictional demo values."
      width="max-w-xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} type="button">
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="booking-form" loading={saving}>
            Confirm booking
          </Button>
        </>
      }
    >
      <form id="booking-form" onSubmit={submit} className="space-y-4">
        {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}

        <Field label="Flight">
          <Select
            value={form.flightId}
            onChange={(event) => setForm({ ...form, flightId: event.target.value })}
            required
          >
            <option value="">Select a flight…</option>
            {flights
              .filter((flight) => flight.status !== "CANCELLED")
              .map((flight) => (
                <option key={flight.id} value={flight.id}>
                  {flight.flightNumber} · {flight.departure.code} → {flight.arrival.code} ·{" "}
                  {formatDate(flight.scheduledDeparture)} {formatTime(flight.scheduledDeparture)} (
                  {flight.seatsAvailable} seats)
                </option>
              ))}
          </Select>
        </Field>

        {selected ? (
          <div className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[11px] text-slate-400">
            <span>
              {selected.bookedCount}/{selected.capacity} booked · {selected.occupancyPct}% load
            </span>
            <StatusBadge status={selected.status} />
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Passenger name">
            <TextInput
              value={form.fullName}
              onChange={(event) => setForm({ ...form, fullName: event.target.value })}
              placeholder="Ananya Iyer"
              required
              minLength={2}
            />
          </Field>
          <Field label="Email">
            <TextInput
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              placeholder="ananya@example.com"
              required
            />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Phone">
            <TextInput
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              placeholder="+91 90000 00000"
              required
              minLength={6}
            />
          </Field>
          <Field label="Seat (optional)">
            <TextInput
              value={form.seatNumber}
              onChange={(event) => setForm({ ...form, seatNumber: event.target.value.toUpperCase() })}
              placeholder="Auto-allocate"
              maxLength={6}
            />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Cabin">
            <Select
              value={form.travelClass}
              onChange={(event) => setForm({ ...form, travelClass: event.target.value })}
            >
              <option value="ECONOMY">Economy</option>
              <option value="PREMIUM">Premium</option>
              <option value="BUSINESS">Business</option>
            </Select>
          </Field>
          <Field label="Channel">
            <Select value={form.channel} onChange={(event) => setForm({ ...form, channel: event.target.value })}>
              <option value="WEB">Web</option>
              <option value="APP">Mobile app</option>
              <option value="COUNTER">Airport counter</option>
              <option value="AGENT">Travel agent</option>
            </Select>
          </Field>
        </div>
      </form>
    </Modal>
  );
}

function CancelBookingModal({
  reservation,
  isAdmin,
  onClose,
  onDone,
}: {
  reservation: ReservationRecord | null;
  isAdmin: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [reservation?.id]);

  async function cancel() {
    if (!reservation) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/reservations/${reservation.id}/cancel`, { method: "POST" });
      toast("Reservation cancelled and seat released", "info");
      onDone();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={Boolean(reservation)}
      onClose={onClose}
      title="Cancel this reservation?"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Keep reservation
          </Button>
          <Button variant="danger" loading={busy} onClick={cancel}>
            Cancel reservation
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}
        {!isAdmin ? (
          <InlineAlert tone="info">
            Cancellations performed by operations staff are audit logged with your account.
          </InlineAlert>
        ) : null}
        {reservation ? (
          <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-3 text-[12px] text-slate-300">
            <p className="font-mono text-white">{reservation.bookingRef}</p>
            <p className="mt-1 text-[11px] text-slate-400">
              {reservation.passenger.fullName} · {reservation.flight.flightNumber} · seat{" "}
              {reservation.passenger.seatNumber ?? "—"}
            </p>
            <p className={cn("mt-1 text-[10.5px]", "text-slate-500")}>
              The seat will be released and the flight's booked count decremented.
            </p>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
