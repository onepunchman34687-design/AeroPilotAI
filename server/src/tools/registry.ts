import { z } from "zod";
import { differenceInMinutes } from "date-fns";
import { prisma } from "../lib/prisma";
import type { AuthUser } from "../lib/auth";
import { badRequest, conflict, notFound } from "../lib/http";
import { isFlightStatus, FLIGHT_STATUSES } from "../lib/time";
import {
  assignAircraft,
  assignGate,
  findFlight,
  getAirportActivity,
  getAvailableAircraft,
  getAvailableGates,
  getCheckInStats,
  getDailyOperationsSummary,
  getDelayedFlights,
  getFlightDetails,
  getOccupancyRanking,
  getPassengersForFlight,
  getPassengerCount,
  listFlights,
  rescheduleFlight,
  searchFlights,
  updateCheckInStatus,
  updateFlightStatus,
} from "../lib/operations";

export interface ToolContext {
  user?: AuthUser;
}

/* ------------------------------ declarations ----------------------------- */

export interface ReadTool {
  name: string;
  description: string;
  parametersJsonSchema: Record<string, unknown>;
  handler: (args: Record<string, unknown>, ctx: ToolContext) => Promise<unknown>;
}

const dateParam = {
  type: "string",
  description: "Calendar date in YYYY-MM-DD form. Defaults to the current operations day.",
};

const flightIdParam = {
  type: "string",
  description: "Flight identifier: either the flight number (e.g. AI-204) or the internal flight id.",
};

function schema(properties: Record<string, unknown>, required: string[] = []) {
  return { type: "object", properties, required };
}

export const readTools: ReadTool[] = [
  {
    name: "get_flights",
    description:
      "List flights on the operations day with optional status, origin, destination and text filters. Use this for 'show all flights today' style questions.",
    parametersJsonSchema: schema({
      date: dateParam,
      status: { type: "string", enum: [...FLIGHT_STATUSES, "ALL"], description: "Filter by flight status." },
      departure: { type: "string", description: "Departure airport code or city, e.g. BLR or Bengaluru." },
      arrival: { type: "string", description: "Arrival airport code or city, e.g. DEL or Delhi." },
      search: { type: "string", description: "Free-text search over flight number, airport or city." },
      limit: { type: "number", description: "Maximum number of flights to return (default 40, max 200)." },
    }),
    handler: async (args) => {
      const parsed = z
        .object({
          date: z.string().optional(),
          status: z.string().optional(),
          departure: z.string().optional(),
          arrival: z.string().optional(),
          search: z.string().optional(),
          limit: z.number().int().min(1).max(200).optional(),
        })
        .parse(args);
      const flights = await listFlights({ ...parsed, limit: parsed.limit ?? 40 }, { aiView: true });
      return {
        operations_day_note:
          "All times are airport local time (Asia/Kolkata) in ISO-8601. This is a simulated schedule, not live aviation data.",
        count: flights.length,
        flights,
      };
    },
  },
  {
    name: "get_flight_details",
    description:
      "Get the full operational record for one flight: timings, gate, terminal, aircraft, occupancy and check-in progress.",
    parametersJsonSchema: schema({ flight_id: flightIdParam }, ["flight_id"]),
    handler: async (args) => {
      const { flight_id } = z.object({ flight_id: z.string().min(1) }).parse(args);
      return getFlightDetails(flight_id, true);
    },
  },
  {
    name: "get_delayed_flights",
    description: "List flights that are currently delayed or cancelled, with delay minutes and the recorded reason.",
    parametersJsonSchema: schema({ date: dateParam }),
    handler: async (args) => {
      const { date } = z.object({ date: z.string().optional() }).parse(args);
      const flights = await getDelayedFlights(date);
      return { count: flights.length, flights };
    },
  },
  {
    name: "get_passengers",
    description:
      "List passengers booked on a flight (name, seat, class, check-in and boarding state). Contact details are deliberately withheld.",
    parametersJsonSchema: schema(
      {
        flight_id: flightIdParam,
        limit: { type: "number", description: "Maximum passengers to return (default 25)." },
        search: { type: "string", description: "Optional passenger name, reference or seat filter." },
      },
      ["flight_id"],
    ),
    handler: async (args) => {
      const parsed = z
        .object({
          flight_id: z.string().min(1),
          limit: z.number().int().min(1).max(100).optional(),
          search: z.string().optional(),
        })
        .parse(args);
      return getPassengersForFlight(parsed.flight_id, {
        limit: parsed.limit ?? 25,
        search: parsed.search,
      });
    },
  },
  {
    name: "get_passenger_count",
    description:
      "Passenger counts for a flight: booked, capacity, seats available, occupancy percentage, checked-in and boarded totals.",
    parametersJsonSchema: schema({ flight_id: flightIdParam }, ["flight_id"]),
    handler: async (args) => {
      const { flight_id } = z.object({ flight_id: z.string().min(1) }).parse(args);
      return getPassengerCount(flight_id);
    },
  },
  {
    name: "get_available_aircraft",
    description: "List aircraft currently marked AVAILABLE, including capacity and the next committed assignment.",
    parametersJsonSchema: schema({
      min_capacity: { type: "number", description: "Only return aircraft with at least this many seats." },
    }),
    handler: async (args) => {
      const { min_capacity } = z.object({ min_capacity: z.number().optional() }).parse(args);
      const aircraft = await getAvailableAircraft(min_capacity);
      return { count: aircraft.length, aircraft };
    },
  },
  {
    name: "get_available_gates",
    description:
      "List gates with terminal, airport, live occupancy and availability. Filter by airport code or city when the user names one.",
    parametersJsonSchema: schema({
      airport_id: { type: "string", description: "Airport code or city, e.g. BLR or Bengaluru." },
    }),
    handler: async (args) => {
      const { airport_id } = z.object({ airport_id: z.string().optional() }).parse(args);
      const gates = await getAvailableGates(airport_id);
      return {
        airport_filter: airport_id ?? "all",
        count: gates.length,
        available: gates.filter((g) => g.available).length,
        gates,
      };
    },
  },
  {
    name: "get_daily_operations_summary",
    description:
      "Summarise the whole operations day: flight counts by status, passenger load factor, check-in progress, disruptions and the next departures.",
    parametersJsonSchema: schema({ date: dateParam }),
    handler: async (args) => {
      const { date } = z.object({ date: z.string().optional() }).parse(args);
      return getDailyOperationsSummary(date);
    },
  },
  {
    name: "search_flights",
    description: "Search flights by departure and/or arrival airport (code or city) on a date.",
    parametersJsonSchema: schema({
      departure: { type: "string", description: "Departure airport code or city." },
      arrival: { type: "string", description: "Arrival airport code or city." },
      date: dateParam,
    }),
    handler: async (args) => {
      const parsed = z
        .object({ departure: z.string().optional(), arrival: z.string().optional(), date: z.string().optional() })
        .parse(args);
      if (!parsed.departure && !parsed.arrival) {
        throw badRequest("Provide a departure airport, an arrival airport, or both");
      }
      return searchFlights(parsed);
    },
  },
  {
    name: "get_occupancy_ranking",
    description: "Rank today's flights by occupancy so the user can see the highest-loaded services.",
    parametersJsonSchema: schema({
      limit: { type: "number", description: "How many flights to return (default 5)." },
    }),
    handler: async (args) => {
      const { limit } = z.object({ limit: z.number().int().min(1).max(25).optional() }).parse(args);
      const flights = await getOccupancyRanking(limit ?? 5);
      return { count: flights.length, flights };
    },
  },
  {
    name: "get_checkin_stats",
    description:
      "Check-in and boarding statistics for the whole day, or for a single flight when flight_id is supplied.",
    parametersJsonSchema: schema({ flight_id: { ...flightIdParam, description: "Optional flight number or id." } }),
    handler: async (args) => {
      const { flight_id } = z.object({ flight_id: z.string().optional() }).parse(args);
      return getCheckInStats(flight_id);
    },
  },
  {
    name: "get_airport_activity",
    description: "Traffic breakdown per airport in the network: terminals, gates, departures, arrivals, delays, passengers.",
    parametersJsonSchema: schema({}),
    handler: async () => {
      const airports = await getAirportActivity();
      return { airports };
    },
  },
];

/* ------------------------------- actions -------------------------------- */

export interface ActionTool {
  name: string;
  description: string;
  parametersJsonSchema: Record<string, unknown>;
  /** Human-readable summary shown in the confirmation card. */
  preview: (args: Record<string, unknown>, ctx: ToolContext) => Promise<string>;
  execute: (args: Record<string, unknown>, ctx: ToolContext) => Promise<unknown>;
}

const actionMeta: Record<
  string,
  { guard: "admin" | "ops" | "any"; verb: string }
> = {
  update_flight_status: { guard: "ops", verb: "Change flight status" },
  reschedule_flight: { guard: "admin", verb: "Reschedule flight" },
  assign_gate: { guard: "ops", verb: "Reassign gate" },
  assign_aircraft: { guard: "admin", verb: "Reassign aircraft" },
  update_checkin_status: { guard: "ops", verb: "Update check-in status" },
};

export const actionTools: ActionTool[] = [
  {
    name: "update_flight_status",
    description:
      "Change a flight's operational status (SCHEDULED, BOARDING, DEPARTED, IN_AIR, LANDED, DELAYED, CANCELLED). Requires user confirmation. Cancelling a flight needs ADMIN role.",
    parametersJsonSchema: schema(
      {
        flight_id: flightIdParam,
        status: { type: "string", enum: [...FLIGHT_STATUSES] },
        reason: { type: "string", description: "Operational reason recorded in the audit log and notifications." },
      },
      ["flight_id", "status"],
    ),
    preview: async (args) => {
      const parsed = z
        .object({ flight_id: z.string().min(1), status: z.string(), reason: z.string().optional() })
        .parse(args);
      if (!isFlightStatus(parsed.status)) throw badRequest("Invalid flight status");
      const flight = await findFlight(parsed.flight_id);
      return `Set ${flight.flightNumber} (${flight.departureAirport.code} → ${flight.arrivalAirport.code}) from ${flight.status} to ${parsed.status}${
        parsed.reason ? ` — reason: ${parsed.reason}` : ""
      }`;
    },
    execute: async (args, ctx) => {
      const parsed = z
        .object({ flight_id: z.string().min(1), status: z.string(), reason: z.string().optional() })
        .parse(args);
      if (!isFlightStatus(parsed.status)) throw badRequest("Invalid flight status");
      return updateFlightStatus(parsed.flight_id, parsed.status, {
        reason: parsed.reason,
        user: ctx.user,
        source: "AI_ASSISTANT",
      });
    },
  },
  {
    name: "reschedule_flight",
    description:
      "Move a flight to a new departure time (ISO-8601 datetime). Arrival shifts by the same block time. Requires user confirmation and ADMIN role.",
    parametersJsonSchema: schema(
      {
        flight_id: flightIdParam,
        new_departure: { type: "string", description: "New departure datetime, ISO-8601, e.g. 2026-11-24T18:45:00" },
        reason: { type: "string", description: "Operational reason for the reschedule." },
      },
      ["flight_id", "new_departure"],
    ),
    preview: async (args) => {
      const parsed = z
        .object({ flight_id: z.string().min(1), new_departure: z.string().min(1), reason: z.string().optional() })
        .parse(args);
      const flight = await findFlight(parsed.flight_id);
      const target = new Date(parsed.new_departure);
      if (Number.isNaN(target.getTime())) throw badRequest("new_departure must be a valid datetime");
      const delta = differenceInMinutes(target, flight.scheduledDeparture);
      return `Move ${flight.flightNumber} (${flight.departureAirport.code} → ${flight.arrivalAirport.code}) from ${flight.scheduledDeparture.toISOString()} to ${target.toISOString()} (${delta >= 0 ? "+" : ""}${delta} min)`;
    },
    execute: async (args, ctx) => {
      const parsed = z
        .object({ flight_id: z.string().min(1), new_departure: z.string().min(1), reason: z.string().optional() })
        .parse(args);
      return rescheduleFlight(parsed.flight_id, parsed.new_departure, {
        reason: parsed.reason,
        user: ctx.user,
        source: "AI_ASSISTANT",
      });
    },
  },
  {
    name: "assign_gate",
    description:
      "Assign or change a gate for a flight. Gate conflicts within the 30-minute turn-around buffer are rejected. Requires user confirmation.",
    parametersJsonSchema: schema(
      {
        flight_id: flightIdParam,
        gate_code: { type: "string", description: "Gate code such as A12 or B4." },
      },
      ["flight_id", "gate_code"],
    ),
    preview: async (args) => {
      const parsed = z.object({ flight_id: z.string().min(1), gate_code: z.string().min(1) }).parse(args);
      const flight = await findFlight(parsed.flight_id);
      return `Assign gate ${parsed.gate_code.toUpperCase()} to ${flight.flightNumber} (currently ${
        flight.gate?.code ?? "unassigned"
      })`;
    },
    execute: async (args, ctx) => {
      const parsed = z.object({ flight_id: z.string().min(1), gate_code: z.string().min(1) }).parse(args);
      return assignGate(parsed.flight_id, parsed.gate_code, { user: ctx.user, source: "AI_ASSISTANT" });
    },
  },
  {
    name: "assign_aircraft",
    description:
      "Assign a fleet aircraft to a flight by registration. Rejects maintenance aircraft, insufficient capacity and overlapping commitments. Requires confirmation.",
    parametersJsonSchema: schema(
      {
        flight_id: flightIdParam,
        registration: { type: "string", description: "Aircraft registration, e.g. VT-APX." },
      },
      ["flight_id", "registration"],
    ),
    preview: async (args) => {
      const parsed = z.object({ flight_id: z.string().min(1), registration: z.string().min(1) }).parse(args);
      const flight = await findFlight(parsed.flight_id);
      return `Assign aircraft ${parsed.registration.toUpperCase()} to ${flight.flightNumber} (currently ${
        flight.aircraft?.registration ?? "none"
      }, ${flight.bookedCount}/${flight.capacity} seats sold)`;
    },
    execute: async (args, ctx) => {
      const parsed = z.object({ flight_id: z.string().min(1), registration: z.string().min(1) }).parse(args);
      return assignAircraft(parsed.flight_id, parsed.registration, { user: ctx.user, source: "AI_ASSISTANT" });
    },
  },
  {
    name: "update_checkin_status",
    description:
      "Check a passenger in or revert their check-in on a flight. Identify the passenger by passenger reference (AP……) or internal id. Requires confirmation.",
    parametersJsonSchema: schema(
      {
        passenger_id: { type: "string", description: "Passenger reference (e.g. AP7K2QX9) or internal id." },
        checked_in: { type: "boolean", description: "true to check in, false to revert." },
      },
      ["passenger_id", "checked_in"],
    ),
    preview: async (args) => {
      const parsed = z.object({ passenger_id: z.string().min(1), checked_in: z.boolean() }).parse(args);
      const passenger = await prisma.passenger.findFirst({
        where: {
          OR: [{ id: parsed.passenger_id }, { passengerRef: parsed.passenger_id.toUpperCase() }],
        },
        include: { flight: true },
      });
      if (!passenger) throw notFound("Passenger not found for check-in change");
      return `${parsed.checked_in ? "Check in" : "Revert check-in for"} ${passenger.fullName} (seat ${
        passenger.seatNumber ?? "unassigned"
      }) on ${passenger.flight.flightNumber}`;
    },
    execute: async (args, ctx) => {
      const parsed = z.object({ passenger_id: z.string().min(1), checked_in: z.boolean() }).parse(args);
      return updateCheckInStatus(parsed.passenger_id, parsed.checked_in, {
        user: ctx.user,
        source: "AI_ASSISTANT",
      });
    },
  },
];

export const actionNames = new Set(actionTools.map((t) => t.name));

export function getActionTool(name: string): ActionTool | undefined {
  return actionTools.find((t) => t.name === name);
}

export function declarationFor(tool: ReadTool | ActionTool) {
  return {
    name: tool.name,
    description: tool.description,
    parametersJsonSchema: tool.parametersJsonSchema,
  };
}

export function allDeclarations() {
  return [...readTools, ...actionTools].map(declarationFor);
}

export async function runReadTool(name: string, args: Record<string, unknown>, ctx: ToolContext) {
  const tool = readTools.find((t) => t.name === name);
  if (!tool) throw notFound(`Unknown tool ${name}`);
  return tool.handler(args, ctx);
}

/* --------------------------- pending action flow ------------------------- */

export const PENDING_TTL_MINUTES = 30;

export async function prepareAction(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolContext & { conversationId?: string | null },
) {
  const tool = getActionTool(name);
  if (!tool) throw notFound(`Unknown action ${name}`);

  const meta = actionMeta[name];
  if (meta.guard === "admin" && ctx.user?.role !== "ADMIN") {
    throw conflict(
      `${meta.verb} requires ADMIN privileges. Ask a network operations administrator to authorise this change.`,
    );
  }
  if (!ctx.user) throw conflict("Sign-in is required to prepare operational changes.");

  const summary = await tool.preview(args, ctx);

  const pending = await prisma.pendingAction.create({
    data: {
      conversationId: ctx.conversationId ?? null,
      userId: ctx.user.id,
      toolName: name,
      args: JSON.stringify(args),
      summary,
      status: "PENDING",
    },
  });

  return {
    status: "AWAITING_USER_CONFIRMATION",
    action_id: pending.id,
    proposed_action: summary,
    required_role: meta.guard === "admin" ? "ADMIN" : "OPS or ADMIN",
    instruction:
      "This change has NOT been executed. Tell the user to review and press Confirm on the action card. Never claim the change is complete.",
  };
}

export async function executePendingAction(id: string, ctx: ToolContext) {
  const pending = await prisma.pendingAction.findUnique({ where: { id } });
  if (!pending) throw notFound("Action request not found");
  if (pending.status !== "PENDING") {
    throw conflict(`This action is already ${pending.status.toLowerCase()} and cannot be executed again.`);
  }
  if (Date.now() - pending.createdAt.getTime() > PENDING_TTL_MINUTES * 60_000) {
    await prisma.pendingAction.update({
      where: { id: pending.id },
      data: { status: "EXPIRED", resolvedAt: new Date() },
    });
    throw conflict("This action request expired. Ask AeroPilot AI to prepare it again.");
  }
  if (pending.userId && ctx.user?.id !== pending.userId && ctx.user?.role !== "ADMIN") {
    throw conflict("Only the operator who requested this action (or an admin) can confirm it.");
  }

  const tool = getActionTool(pending.toolName);
  if (!tool) throw notFound(`Unknown action ${pending.toolName}`);

  const args = JSON.parse(pending.args) as Record<string, unknown>;
  const result = await tool.execute(args, ctx);

  const updated = await prisma.pendingAction.update({
    where: { id: pending.id },
    data: { status: "EXECUTED", result: JSON.stringify(result), resolvedAt: new Date() },
  });

  if (pending.conversationId) {
    await prisma.chatMessage.create({
      data: {
        conversationId: pending.conversationId,
        role: "assistant",
        content: `✅ **Action executed** — ${pending.summary}\n\nConfirmed by ${ctx.user?.name ?? "operator"}. The change is now persisted in the operations database and written to the audit log.`,
        toolCalls: JSON.stringify([{ name: pending.toolName, args, executed: true }]),
      },
    });
    await prisma.chatConversation.update({
      where: { id: pending.conversationId },
      data: { updatedAt: new Date() },
    });
  }

  return { status: updated.status, summary: pending.summary, result };
}

export async function rejectPendingAction(id: string, ctx: ToolContext) {
  const pending = await prisma.pendingAction.findUnique({ where: { id } });
  if (!pending) throw notFound("Action request not found");
  if (pending.status !== "PENDING") throw conflict("This action is no longer pending");
  const updated = await prisma.pendingAction.update({
    where: { id },
    data: { status: "REJECTED", resolvedAt: new Date() },
  });
  if (pending.conversationId) {
    await prisma.chatMessage.create({
      data: {
        conversationId: pending.conversationId,
        role: "assistant",
        content: `✋ Action dismissed — ${pending.summary} was cancelled by ${ctx.user?.name ?? "the operator"}. No records were changed.`,
      },
    });
  }
  return { status: updated.status };
}

export async function expirySweep() {
  const cutoff = new Date(Date.now() - PENDING_TTL_MINUTES * 60_000);
  await prisma.pendingAction.updateMany({
    where: { status: "PENDING", createdAt: { lt: cutoff } },
    data: { status: "EXPIRED" },
  });
}
