import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  Plane,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { useApi } from "../hooks/useApi";
import { api, formatApiError } from "../lib/api";
import type { Flight, FlightStatus, OptionsData } from "../lib/types";
import { cn, formatDate, formatTime, inputDateTime, statusMeta } from "../lib/utils";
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
  Textarea,
  toast,
} from "../components/ui";

interface FormState {
  flightNumber: string;
  airline: string;
  departureAirportId: string;
  arrivalAirportId: string;
  scheduledDeparture: string;
  scheduledArrival: string;
  aircraftId: string;
  gateId: string;
  status: FlightStatus;
  baseFare: string;
  remarks: string;
}

const emptyForm: FormState = {
  flightNumber: "",
  airline: "AeroPilot Airways",
  departureAirportId: "",
  arrivalAirportId: "",
  scheduledDeparture: "",
  scheduledArrival: "",
  aircraftId: "",
  gateId: "",
  status: "SCHEDULED",
  baseFare: "5200",
  remarks: "",
};

export default function FlightSchedule() {
  const { isAdmin } = useAuth();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [date, setDate] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Flight | null>(null);
  const [cancelling, setCancelling] = useState<Flight | null>(null);

  const query = new URLSearchParams();
  if (date) query.set("date", date);
  if (status !== "ALL") query.set("status", status);
  if (search.trim()) query.set("search", search.trim());
  query.set("limit", "300");

  const { data, loading, error, refetch } = useApi<{ flights: Flight[] }>(`/flights?${query.toString()}`, [
    date,
    status,
    search,
  ]);
  const options = useApi<OptionsData>("/flights/options");
  const flights = data?.flights ?? [];

  const statusOptions = useMemo(
    () => ["ALL", "SCHEDULED", "BOARDING", "DEPARTED", "IN_AIR", "LANDED", "DELAYED", "CANCELLED"],
    [],
  );

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(flight: Flight) {
    setEditing(flight);
    setFormOpen(true);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Schedule planning"
        title="Flight schedule"
        subtitle="Create and maintain the simulated schedule. Gate and aircraft conflicts are validated server-side."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={refetch} icon={<RefreshCw className="h-3.5 w-3.5" />}>
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={openCreate}
              disabled={!isAdmin}
              title={isAdmin ? "Create a flight" : "Administrator role required"}
            >
              New flight
            </Button>
          </>
        }
      />

      {!isAdmin ? (
        <InlineAlert tone="info">
          You are signed in as operations staff. Schedule creation, editing, aircraft assignment and cancellations are
          restricted to administrators.
        </InlineAlert>
      ) : null}

      <Panel className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 lg:flex-row lg:items-center">
          <div className="lg:w-72">
            <SearchInput value={search} onChange={setSearch} placeholder="Flight number, airport or city…" />
          </div>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} className="lg:w-44">
            {statusOptions.map((value) => (
              <option key={value} value={value}>
                {value === "ALL" ? "All statuses" : statusMeta(value).label}
              </option>
            ))}
          </Select>
          <TextInput
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="lg:w-44"
            aria-label="Operations date"
          />
          <div className="flex items-center gap-2 text-[11px] text-slate-500 lg:ml-auto">
            <CalendarClock className="h-3.5 w-3.5" />
            {flights.length} sectors {date ? `on ${date}` : "on the current operations day"}
          </div>
        </div>

        {loading && !data ? (
          <div className="p-4">
            <LoadingBlock label="Loading schedule…" />
          </div>
        ) : error ? (
          <div className="p-4">
            <InlineAlert tone="error">{error}</InlineAlert>
          </div>
        ) : flights.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title="No flights found"
              description="Adjust the filters, clear the date, or create a new sector."
              action={isAdmin ? <Button size="sm" onClick={openCreate} icon={<Plus className="h-3.5 w-3.5" />}>New flight</Button> : undefined}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Flight</th>
                  <th>Route</th>
                  <th>Departure</th>
                  <th>Arrival</th>
                  <th>Aircraft / gate</th>
                  <th>Seats</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {flights.map((flight) => (
                  <tr key={flight.id}>
                    <td>
                      <p className="font-mono text-[12px] font-medium text-white">{flight.flightNumber}</p>
                      <p className="text-[10px] text-slate-500">{flight.airline}</p>
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[12px] text-slate-200">{flight.departure.code}</span>
                        <ArrowRight className="h-3 w-3 text-slate-600" />
                        <span className="font-mono text-[12px] text-slate-200">{flight.arrival.code}</span>
                      </div>
                      <p className="text-[10px] text-slate-500">
                        {flight.departure.city} → {flight.arrival.city}
                      </p>
                    </td>
                    <td>
                      <p className="font-mono text-[12px] text-slate-200">{formatTime(flight.scheduledDeparture)}</p>
                      <p className="text-[10px] text-slate-500">{formatDate(flight.scheduledDeparture)}</p>
                    </td>
                    <td>
                      <p className="font-mono text-[12px] text-slate-200">{formatTime(flight.scheduledArrival)}</p>
                      <p className="text-[10px] text-slate-500">{formatDate(flight.scheduledArrival)}</p>
                    </td>
                    <td>
                      <p className="font-mono text-[11.5px] text-slate-300">{flight.aircraft ?? "—"}</p>
                      <p className="text-[10px] text-slate-500">
                        {flight.gate ?? "No gate"} · {flight.terminal ?? "—"}
                      </p>
                    </td>
                    <td>
                      <p className="text-[12px] tabular-nums text-slate-200">
                        {flight.bookedCount}/{flight.capacity}
                      </p>
                      <p className="text-[10px] text-slate-500">{flight.occupancyPct}% load</p>
                    </td>
                    <td>
                      <StatusBadge status={flight.status} />
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openEdit(flight)}
                          disabled={!isAdmin}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-rose-300 hover:bg-rose-500/10 hover:text-rose-200"
                          disabled={!isAdmin || flight.status === "CANCELLED"}
                          onClick={() => setCancelling(flight)}
                          icon={<Trash2 className="h-3 w-3" />}
                          aria-label={`Cancel ${flight.flightNumber}`}
                        >
                          Cancel
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <FlightFormModal
        open={formOpen}
        flight={editing}
        options={options.data}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          refetch();
        }}
      />

      <CancelFlightModal
        flight={cancelling}
        onClose={() => setCancelling(null)}
        onDone={() => {
          setCancelling(null);
          refetch();
        }}
      />
    </div>
  );
}

function FlightFormModal({
  open,
  flight,
  options,
  onClose,
  onSaved,
}: {
  open: boolean;
  flight: Flight | null;
  options: OptionsData | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (flight) {
      setForm({
        flightNumber: flight.flightNumber,
        airline: flight.airline,
        departureAirportId: options?.airports.find((a) => a.code === flight.departure.code)?.id ?? "",
        arrivalAirportId: options?.airports.find((a) => a.code === flight.arrival.code)?.id ?? "",
        scheduledDeparture: inputDateTime(flight.scheduledDeparture),
        scheduledArrival: inputDateTime(flight.scheduledArrival),
        aircraftId: flight.aircraftId ?? "",
        gateId: flight.gateId ?? "",
        status: flight.status,
        baseFare: String(flight.baseFare),
        remarks: flight.remarks ?? "",
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, flight, options]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "scheduledDeparture" && value && !current.scheduledArrival) {
        const start = new Date(String(value));
        if (!Number.isNaN(start.getTime())) {
          next.scheduledArrival = inputDateTime(new Date(start.getTime() + 2 * 60 * 60 * 1000));
        }
      }
      return next;
    });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        flightNumber: form.flightNumber.trim().toUpperCase(),
        airline: form.airline.trim() || "AeroPilot Airways",
        departureAirportId: form.departureAirportId,
        arrivalAirportId: form.arrivalAirportId,
        scheduledDeparture: new Date(form.scheduledDeparture).toISOString(),
        scheduledArrival: new Date(form.scheduledArrival).toISOString(),
        aircraftId: form.aircraftId || null,
        gateId: form.gateId || null,
        status: form.status,
        baseFare: Number(form.baseFare),
        remarks: form.remarks.trim() || null,
      };
      if (flight) {
        await api(`/flights/${flight.id}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast(`${payload.flightNumber} updated`);
      } else {
        await api("/flights", { method: "POST", body: JSON.stringify(payload) });
        toast(`${payload.flightNumber} added to the schedule`);
      }
      onSaved();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setSaving(false);
    }
  }

  const gates = useMemo(
    () => (options?.gates ?? []).filter((gate) => gate.terminal.airport.code === (options?.airports.find((a) => a.id === form.departureAirportId)?.code ?? "")),
    [options, form.departureAirportId],
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={flight ? `Edit ${flight.flightNumber}` : "Create a new flight"}
      description="Times are entered in local airport time and stored with full timestamps."
      width="max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} type="button">
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="flight-form" loading={saving}>
            {flight ? "Save changes" : "Create flight"}
          </Button>
        </>
      }
    >
      <form id="flight-form" onSubmit={submit} className="space-y-4">
        {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Flight number">
            <TextInput
              value={form.flightNumber}
              onChange={(event) => update("flightNumber", event.target.value)}
              placeholder="AI-231"
              required
              maxLength={12}
            />
          </Field>
          <Field label="Airline">
            <TextInput
              value={form.airline}
              onChange={(event) => update("airline", event.target.value)}
              placeholder="AeroPilot Airways"
            />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Departure airport">
            <Select
              value={form.departureAirportId}
              onChange={(event) => update("departureAirportId", event.target.value)}
              required
            >
              <option value="">Select airport…</option>
              {(options?.airports ?? []).map((airport) => (
                <option key={airport.id} value={airport.id}>
                  {airport.code} · {airport.city}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Arrival airport">
            <Select
              value={form.arrivalAirportId}
              onChange={(event) => update("arrivalAirportId", event.target.value)}
              required
            >
              <option value="">Select airport…</option>
              {(options?.airports ?? []).map((airport) => (
                <option key={airport.id} value={airport.id}>
                  {airport.code} · {airport.city}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Scheduled departure">
            <TextInput
              type="datetime-local"
              value={form.scheduledDeparture}
              onChange={(event) => update("scheduledDeparture", event.target.value)}
              required
            />
          </Field>
          <Field label="Scheduled arrival">
            <TextInput
              type="datetime-local"
              value={form.scheduledArrival}
              onChange={(event) => update("scheduledArrival", event.target.value)}
              required
            />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Aircraft" hint="Capacity is taken from the selected aircraft.">
            <Select value={form.aircraftId} onChange={(event) => update("aircraftId", event.target.value)}>
              <option value="">Unassigned</option>
              {(options?.aircraft ?? []).map((aircraft) => (
                <option key={aircraft.id} value={aircraft.id}>
                  {aircraft.registration} · {aircraft.model} ({aircraft.capacity})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Gate">
            <Select value={form.gateId} onChange={(event) => update("gateId", event.target.value)}>
              <option value="">Unassigned</option>
              {gates.map((gate) => (
                <option key={gate.id} value={gate.id}>
                  {gate.code} · {gate.terminal.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Status">
            <Select value={form.status} onChange={(event) => update("status", event.target.value as FlightStatus)}>
              {["SCHEDULED", "BOARDING", "DEPARTED", "IN_AIR", "LANDED", "DELAYED", "CANCELLED"].map((value) => (
                <option key={value} value={value}>
                  {value.replaceAll("_", " ")}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Base fare (INR)">
            <TextInput
              type="number"
              min={0}
              step={100}
              value={form.baseFare}
              onChange={(event) => update("baseFare", event.target.value)}
            />
          </Field>
        </div>

        <Field label="Operational remarks" hint="Shown to operations staff and used as the AI disruption reason.">
          <Textarea
            value={form.remarks}
            onChange={(event) => update("remarks", event.target.value)}
            placeholder="Crew rotation, weather, engineering…"
            maxLength={400}
          />
        </Field>

        <div className="flex items-start gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-[10.5px] text-slate-500">
          <Plane className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Creating a flight publishes a schedule notification. Conflicting gate or aircraft assignments are rejected by
          the API to protect the operation.
        </div>
      </form>
    </Modal>
  );
}

function CancelFlightModal({
  flight,
  onClose,
  onDone,
}: {
  flight: Flight | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setReason("");
    setError(null);
  }, [flight?.id]);

  async function cancel() {
    if (!flight) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/flights/${flight.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "CANCELLED", reason: reason || "Cancelled by operations control" }),
      });
      toast(`${flight.flightNumber} cancelled — passengers flagged for re-accommodation`, "info");
      onDone();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={Boolean(flight)}
      onClose={onClose}
      title={flight ? `Cancel ${flight.flightNumber}?` : "Cancel flight"}
      description="This is a simulated operation. The cancellation is logged and an alert is raised."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Keep flight
          </Button>
          <Button variant="danger" loading={busy} onClick={cancel}>
            Confirm cancellation
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}
        {flight ? (
          <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-3 text-[12px] text-slate-300">
            <div className="flex items-center gap-2">
              <span className="font-mono text-white">{flight.flightNumber}</span>
              <span className="text-slate-600">·</span>
              <span>
                {flight.departure.code} → {flight.arrival.code}
              </span>
              <span className="ml-auto">
                <StatusBadge status={flight.status} />
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              {flight.bookedCount} passengers are booked on this sector.
            </p>
          </div>
        ) : null}
        <Field label="Cancellation reason">
          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Crew coverage, weather, engineering…"
            maxLength={300}
          />
        </Field>
        <div className={cn("text-[10.5px]", "text-slate-500")}>
          Cancelling raises a critical alert, writes an audit entry and marks affected passengers for re-accommodation.
        </div>
      </div>
    </Modal>
  );
}
