import { Prisma } from "@prisma/client";
import { addMinutes, format, startOfDay } from "date-fns";
import { prisma } from "./prisma";
import { badRequest, conflict, notFound } from "./http";
import { logAudit } from "./audit";
import type { AuthUser } from "./auth";
import {
  clamp,
  dayRange,
  FLIGHT_STATUSES,
  isFlightStatus,
  minutesBetween,
  resolveOperationsDay,
  timeLabel,
  type FlightStatus,
} from "./time";

const GATE_BUFFER_MIN = 30;

export const flightInclude = {
  departureAirport: { select: { id: true, code: true, city: true, name: true } },
  arrivalAirport: { select: { id: true, code: true, city: true, name: true } },
  gate: {
    select: {
      id: true,
      code: true,
      terminal: { select: { id: true, name: true, airport: { select: { code: true } } } },
    },
  },
  aircraft: {
    select: { id: true, registration: true, model: true, manufacturer: true, capacity: true, status: true },
  },
} satisfies Prisma.FlightInclude;

type FlightWithRelations = Prisma.FlightGetPayload<{ include: typeof flightInclude }>;

/* --------------------------------- views --------------------------------- */

export function toFlightView(f: FlightWithRelations) {
  const occupancyPct = f.capacity > 0 ? Math.round((f.bookedCount / f.capacity) * 100) : 0;
  return {
    id: f.id,
    flightNumber: f.flightNumber,
    airline: f.airline,
    status: f.status,
    departure: {
      code: f.departureAirport.code,
      city: f.departureAirport.city,
      airport: f.departureAirport.name,
      time: f.scheduledDeparture,
      actual: f.actualDeparture,
      gate: f.gate?.code ?? null,
      terminal: f.terminalName ?? f.gate?.terminal.name ?? null,
    },
    arrival: {
      code: f.arrivalAirport.code,
      city: f.arrivalAirport.city,
      airport: f.arrivalAirport.name,
      time: f.scheduledArrival,
      actual: f.actualArrival,
    },
    scheduledDeparture: f.scheduledDeparture,
    actualDeparture: f.actualDeparture,
    scheduledArrival: f.scheduledArrival,
    actualArrival: f.actualArrival,
    gateId: f.gateId,
    gate: f.gate?.code ?? null,
    terminalId: f.terminalId,
    terminal: f.terminalName ?? f.gate?.terminal.name ?? null,
    aircraftId: f.aircraftId,
    aircraft: f.aircraft ? f.aircraft.registration : null,
    aircraftModel: f.aircraft?.model ?? null,
    capacity: f.capacity,
    bookedCount: f.bookedCount,
    occupancyPct,
    seatsAvailable: Math.max(f.capacity - f.bookedCount, 0),
    delayMinutes: f.delayMinutes,
    baseFare: f.baseFare,
    remarks: f.remarks ?? null,
    createdAt: f.createdAt,
    updatedAt: f.updatedAt,
  };
}

/** Compact flight representation handed to the language model. */
export function toAiFlight(f: FlightWithRelations) {
  return {
    flight_id: f.id,
    flight_number: f.flightNumber,
    status: f.status,
    route: `${f.departureAirport.code} → ${f.arrivalAirport.code}`,
    departure_city: f.departureAirport.city,
    arrival_city: f.arrivalAirport.city,
    scheduled_departure: f.scheduledDeparture.toISOString(),
    scheduled_arrival: f.scheduledArrival.toISOString(),
    actual_departure: f.actualDeparture?.toISOString() ?? null,
    actual_arrival: f.actualArrival?.toISOString() ?? null,
    gate: f.gate?.code ?? null,
    terminal: f.terminalName ?? f.gate?.terminal.name ?? null,
    aircraft: f.aircraft?.registration ?? null,
    passengers_booked: f.bookedCount,
    capacity: f.capacity,
    occupancy_pct: f.capacity ? Math.round((f.bookedCount / f.capacity) * 100) : 0,
    delay_minutes: f.delayMinutes,
  };
}

export function toPassengerView(p: {
  id: string;
  passengerRef: string;
  fullName: string;
  email: string;
  phone: string;
  seatNumber: string | null;
  travelClass: string;
  checkInStatus: string;
  boardingStatus: string;
  frequentFlyerTier: string | null;
  specialAssistance: string | null;
  flightId: string;
  flight?: { flightNumber: string; status: string } | null;
}) {
  return {
    id: p.id,
    passengerRef: p.passengerRef,
    fullName: p.fullName,
    email: p.email,
    phone: p.phone,
    seatNumber: p.seatNumber,
    travelClass: p.travelClass,
    checkInStatus: p.checkInStatus,
    boardingStatus: p.boardingStatus,
    frequentFlyerTier: p.frequentFlyerTier,
    specialAssistance: p.specialAssistance,
    flightId: p.flightId,
    flightNumber: p.flight?.flightNumber ?? null,
    flightStatus: p.flight?.status ?? null,
  };
}

/* -------------------------------- queries -------------------------------- */

export interface FlightFilters {
  date?: string;
  status?: string;
  departure?: string;
  arrival?: string;
  search?: string;
  aircraftId?: string;
  limit?: number;
}

function flightWhere(filters: FlightFilters, range?: { from: Date; to: Date }): Prisma.FlightWhereInput {
  const where: Prisma.FlightWhereInput = {};
  if (range) where.scheduledDeparture = { gte: range.from, lte: range.to };
  if (filters.status && filters.status !== "ALL") where.status = filters.status.toUpperCase();
  if (filters.aircraftId) where.aircraftId = filters.aircraftId;
  const search = filters.search?.trim();
  if (search) {
    const term = search.toUpperCase();
    where.OR = [
      { flightNumber: { contains: search } },
      { departureAirport: { is: { code: { contains: term } } } },
      { arrivalAirport: { is: { code: { contains: term } } } },
      { departureAirport: { is: { city: { contains: search } } } },
      { arrivalAirport: { is: { city: { contains: search } } } },
    ];
  }
  if (filters.departure) {
    where.departureAirport = {
      is: {
        OR: [
          { code: filters.departure.toUpperCase() },
          { city: { contains: filters.departure } },
        ],
      },
    };
  }
  if (filters.arrival) {
    where.arrivalAirport = {
      is: {
        OR: [{ code: filters.arrival.toUpperCase() }, { city: { contains: filters.arrival } }],
      },
    };
  }
  return where;
}

export async function listFlights(filters: FlightFilters = {}, options: { aiView?: boolean } = {}) {
  const range = filters.date ? dayRange(await resolveOperationsDay(filters.date)) : undefined;
  const flights = await prisma.flight.findMany({
    where: flightWhere(filters, range),
    include: flightInclude,
    orderBy: { scheduledDeparture: "asc" },
    take: clamp(filters.limit ?? 200, 1, 300),
  });
  return options.aiView ? flights.map(toAiFlight) : flights.map(toFlightView);
}

export async function flightsForOperationsDay(dateInput?: string) {
  const day = await resolveOperationsDay(dateInput);
  const { from, to } = dayRange(day);
  return prisma.flight.findMany({
    where: { scheduledDeparture: { gte: from, lte: to } },
    include: flightInclude,
    orderBy: { scheduledDeparture: "asc" },
  });
}

async function findFlight(idOrNumber: string) {
  const key = idOrNumber.trim();
  const flight = await prisma.flight.findFirst({
    where: {
      OR: [{ id: key }, { flightNumber: { equals: key } }, { flightNumber: { equals: key.toUpperCase() } }],
    },
    include: flightInclude,
  });
  if (!flight) throw notFound(`Flight "${idOrNumber}" was not found in the operations database.`);
  return flight;
}

export async function getFlightDetails(idOrNumber: string, aiView = true) {
  const flight = await findFlight(idOrNumber);
  if (!aiView) {
    const passengers = await prisma.passenger.findMany({
      where: { flightId: flight.id },
      orderBy: { seatNumber: "asc" },
      take: 400,
    });
    return {
      flight: toFlightView(flight),
      passengers: passengers.map((p) => toPassengerView(p)),
    };
  }
  const [checkedIn, boarded, classes] = await Promise.all([
    prisma.passenger.count({ where: { flightId: flight.id, checkInStatus: "CHECKED_IN" } }),
    prisma.passenger.count({ where: { flightId: flight.id, boardingStatus: "BOARDED" } }),
    prisma.passenger.groupBy({ by: ["travelClass"], where: { flightId: flight.id }, _count: { _all: true } }),
  ]);
  return {
    ...toAiFlight(flight),
    airline: flight.airline,
    remarks: flight.remarks ?? null,
    checked_in_passengers: checkedIn,
    boarded_passengers: boarded,
    travel_class_breakdown: classes.map((c) => ({ class: c.travelClass, passengers: c._count._all })),
    seats_available: Math.max(flight.capacity - flight.bookedCount, 0),
  };
}

export async function getDelayedFlights(dateInput?: string) {
  const day = await resolveOperationsDay(dateInput);
  const { from, to } = dayRange(day);
  const flights = await prisma.flight.findMany({
    where: {
      status: { in: ["DELAYED", "CANCELLED"] },
      scheduledDeparture: { gte: from, lte: to },
    },
    include: flightInclude,
    orderBy: { scheduledDeparture: "asc" },
  });
  return flights.map((f) => ({
    ...toAiFlight(f),
    reason: f.remarks ?? "Operational disruption under review",
  }));
}

export async function getPassengersForFlight(
  flightIdOrNumber: string,
  options: { limit?: number; search?: string } = {},
) {
  const flight = await findFlight(flightIdOrNumber);
  const passengers = await prisma.passenger.findMany({
    where: {
      flightId: flight.id,
      ...(options.search
        ? {
            OR: [
              { fullName: { contains: options.search } },
              { passengerRef: { contains: options.search.toUpperCase() } },
              { seatNumber: { contains: options.search.toUpperCase() } },
            ],
          }
        : {}),
    },
    orderBy: { seatNumber: "asc" },
    take: clamp(options.limit ?? 30, 1, 200),
  });
  return {
    flight_number: flight.flightNumber,
    flight_id: flight.id,
    status: flight.status,
    route: `${flight.departureAirport.code} → ${flight.arrivalAirport.code}`,
    total_in_manifest: flight.bookedCount,
    returned: passengers.length,
    passengers: passengers.map((p) => ({
      passenger_id: p.id,
      reference: p.passengerRef,
      name: p.fullName,
      seat: p.seatNumber,
      class: p.travelClass,
      check_in: p.checkInStatus,
      boarding: p.boardingStatus,
      // Contact details are intentionally withheld from the assistant.
    })),
  };
}

export async function getPassengerCount(flightIdOrNumber: string) {
  const flight = await findFlight(flightIdOrNumber);
  const [checkedIn, boarded, byClass] = await Promise.all([
    prisma.passenger.count({ where: { flightId: flight.id, checkInStatus: "CHECKED_IN" } }),
    prisma.passenger.count({ where: { flightId: flight.id, boardingStatus: "BOARDED" } }),
    prisma.passenger.groupBy({ by: ["travelClass"], where: { flightId: flight.id }, _count: { _all: true } }),
  ]);
  return {
    flight_number: flight.flightNumber,
    route: `${flight.departureAirport.code} → ${flight.arrivalAirport.code}`,
    status: flight.status,
    booked_passengers: flight.bookedCount,
    capacity: flight.capacity,
    seats_available: Math.max(flight.capacity - flight.bookedCount, 0),
    occupancy_pct: flight.capacity ? Math.round((flight.bookedCount / flight.capacity) * 100) : 0,
    checked_in: checkedIn,
    boarded,
    by_class: byClass.map((c) => ({ class: c.travelClass, count: c._count._all })),
  };
}

export async function getAvailableAircraft(minCapacity?: number) {
  const now = new Date();
  const horizon = addMinutes(now, 6 * 60);
  const aircraft = await prisma.aircraft.findMany({
    where: { status: "AVAILABLE", ...(minCapacity ? { capacity: { gte: minCapacity } } : {}) },
    orderBy: { capacity: "desc" },
  });
  const result = [] as Array<Record<string, unknown>>;
  for (const a of aircraft) {
    const upcoming = await prisma.flight.findFirst({
      where: {
        aircraftId: a.id,
        status: { not: "CANCELLED" },
        scheduledDeparture: { gte: now, lte: horizon },
      },
      orderBy: { scheduledDeparture: "asc" },
      select: { flightNumber: true, scheduledDeparture: true },
    });
    result.push({
      registration: a.registration,
      model: a.model,
      manufacturer: a.manufacturer,
      capacity: a.capacity,
      status: a.status,
      next_maintenance: a.nextMaintenance?.toISOString() ?? null,
      next_assignment: upcoming
        ? { flight_number: upcoming.flightNumber, departure: upcoming.scheduledDeparture.toISOString() }
        : null,
    });
  }
  return result;
}

export async function getAvailableGates(airportCode?: string) {
  const gates = await prisma.gate.findMany({
    where: {
      ...(airportCode
        ? {
            terminal: {
              airport: {
                OR: [{ code: airportCode.toUpperCase() }, { city: { contains: airportCode } }],
              },
            },
          }
        : {}),
    },
    include: { terminal: { include: { airport: true } } },
    orderBy: [{ terminal: { airport: { code: "asc" } } }, { code: "asc" }],
  });
  const now = new Date();
  const result = [] as Array<Record<string, unknown>>;
  for (const g of gates) {
    const active = await prisma.flight.findFirst({
      where: {
        gateId: g.id,
        status: { in: ["BOARDING", "DELAYED", "SCHEDULED", "DEPARTED", "IN_AIR"] },
        scheduledArrival: { gte: now },
      },
      orderBy: { scheduledDeparture: "asc" },
      select: { flightNumber: true, status: true, scheduledDeparture: true },
    });
    result.push({
      gate: g.code,
      terminal: g.terminal.name,
      airport: g.terminal.airport.code,
      airport_name: g.terminal.airport.name,
      status: g.status,
      occupied_by: active
        ? { flight_number: active.flightNumber, state: active.status, departure: active.scheduledDeparture.toISOString() }
        : null,
      available: !active && g.status === "AVAILABLE",
    });
  }
  return result;
}

export async function getCheckInStats(flightIdOrNumber?: string) {
  if (flightIdOrNumber) {
    const flight = await findFlight(flightIdOrNumber);
    const [checkedIn, boarded, total] = await Promise.all([
      prisma.passenger.count({ where: { flightId: flight.id, checkInStatus: "CHECKED_IN" } }),
      prisma.passenger.count({ where: { flightId: flight.id, boardingStatus: "BOARDED" } }),
      prisma.passenger.count({ where: { flightId: flight.id } }),
    ]);
    return {
      flight_number: flight.flightNumber,
      booked: total,
      checked_in: checkedIn,
      not_checked_in: total - checkedIn,
      boarded,
      awaiting_boarding: checkedIn - boarded,
      check_in_rate_pct: total ? Math.round((checkedIn / total) * 100) : 0,
    };
  }
  const day = await resolveOperationsDay();
  const { from, to } = dayRange(day);
  const flights = await prisma.flight.findMany({
    where: { scheduledDeparture: { gte: from, lte: to }, status: { not: "CANCELLED" } },
    select: { id: true, flightNumber: true, bookedCount: true, capacity: true, status: true },
  });
  const ids = flights.map((f) => f.id);
  const [checkedIn, boarded] = await Promise.all([
    prisma.passenger.count({ where: { flightId: { in: ids }, checkInStatus: "CHECKED_IN" } }),
    prisma.passenger.count({ where: { flightId: { in: ids }, boardingStatus: "BOARDED" } }),
  ]);
  const total = flights.reduce((sum, f) => sum + f.bookedCount, 0);
  return {
    operations_date: format(day, "yyyy-MM-dd"),
    total_booked_passengers: total,
    checked_in: checkedIn,
    not_checked_in: total - checkedIn,
    boarded,
    awaiting_boarding: checkedIn - boarded,
    check_in_rate_pct: total ? Math.round((checkedIn / total) * 100) : 0,
  };
}

export async function getOccupancyRanking(limit = 6) {
  const day = await resolveOperationsDay();
  const { from, to } = dayRange(day);
  const flights = await prisma.flight.findMany({
    where: { scheduledDeparture: { gte: from, lte: to }, status: { not: "CANCELLED" } },
    include: flightInclude,
    orderBy: { bookedCount: "desc" },
    take: clamp(limit, 1, 25),
  });
  return flights
    .map((f) => ({
      flight_number: f.flightNumber,
      route: `${f.departureAirport.code} → ${f.arrivalAirport.code}`,
      status: f.status,
      booked: f.bookedCount,
      capacity: f.capacity,
      occupancy_pct: f.capacity ? Math.round((f.bookedCount / f.capacity) * 100) : 0,
      departure: f.scheduledDeparture.toISOString(),
    }))
    .sort((a, b) => b.occupancy_pct - a.occupancy_pct);
}

export async function searchFlights(args: { departure?: string; arrival?: string; date?: string; departAfter?: string }) {
  const day = await resolveOperationsDay(args.date);
  const { from, to } = dayRange(day);
  const where: Prisma.FlightWhereInput = {
    scheduledDeparture: { gte: from, lte: to },
    ...(args.departure
      ? {
          departureAirport: {
            is: {
              OR: [{ code: args.departure.toUpperCase() }, { city: { contains: args.departure } }],
            },
          },
        }
      : {}),
    ...(args.arrival
      ? {
          arrivalAirport: {
            is: { OR: [{ code: args.arrival.toUpperCase() }, { city: { contains: args.arrival } }] },
          },
        }
      : {}),
  };
  const flights = await prisma.flight.findMany({
    where,
    include: flightInclude,
    orderBy: { scheduledDeparture: "asc" },
    take: 40,
  });
  return {
    operations_date: format(day, "yyyy-MM-dd"),
    criteria: {
      departure: args.departure ?? "any",
      arrival: args.arrival ?? "any",
    },
    matches: flights.length,
    flights: flights.map(toAiFlight),
  };
}

/* ------------------------------ aggregations ----------------------------- */

export async function getOverview(dateInput?: string) {
  const day = await resolveOperationsDay(dateInput);
  const flights = await flightsForOperationsDay(format(day, "yyyy-MM-dd"));
  const ids = flights.map((f) => f.id);

  const [passengerTotal, checkedIn, boarded, aircraft, notifications] = await Promise.all([
    prisma.passenger.count({ where: { flightId: { in: ids } } }),
    prisma.passenger.count({ where: { flightId: { in: ids }, checkInStatus: "CHECKED_IN" } }),
    prisma.passenger.count({ where: { flightId: { in: ids }, boardingStatus: "BOARDED" } }),
    prisma.aircraft.findMany({ orderBy: { registration: "asc" } }),
    prisma.notification.findMany({ where: { read: false }, orderBy: { createdAt: "desc" }, take: 6 }),
  ]);

  const byStatus = (status: string | string[]) =>
    flights.filter((f) => (Array.isArray(status) ? status.includes(f.status) : f.status === status)).length;

  const airportMap = new Map<
    string,
    { code: string; city: string; departures: number; arrivals: number; delayed: number; total: number }
  >();
  for (const f of flights) {
    for (const airport of [f.departureAirport, f.arrivalAirport]) {
      const entry = airportMap.get(airport.code) ?? {
        code: airport.code,
        city: airport.city,
        departures: 0,
        arrivals: 0,
        delayed: 0,
        total: 0,
      };
      if (airport.code === f.departureAirport.code) entry.departures += 1;
      else entry.arrivals += 1;
      if (f.status === "DELAYED") entry.delayed += 1;
      entry.total += 1;
      airportMap.set(airport.code, entry);
    }
  }

  const hourly = Array.from({ length: 24 }, (_, hour) => ({
    hour: `${String(hour).padStart(2, "0")}:00`,
    departures: 0,
    arrivals: 0,
  }));
  for (const f of flights) {
    hourly[f.scheduledDeparture.getHours()].departures += 1;
    hourly[f.scheduledArrival.getHours()].arrivals += 1;
  }

  const classes = await prisma.passenger.groupBy({
    by: ["travelClass"],
    where: { flightId: { in: ids } },
    _count: { _all: true },
  });

  const totalFlights = flights.length;
  const onTimeOrLanded = flights.filter(
    (f) => f.status === "LANDED" && (!f.actualArrival || minutesBetween(f.scheduledArrival, f.actualArrival) <= 15),
  ).length;
  const landed = byStatus("LANDED");

  const loadFactor = flights.reduce((sum, f) => sum + f.bookedCount, 0);
  const capacity = flights.reduce((sum, f) => sum + f.capacity, 0);

  return {
    operationsDate: format(day, "yyyy-MM-dd"),
    stats: {
      totalFlights,
      airborne: byStatus("IN_AIR"),
      boarding: byStatus("BOARDING"),
      delayed: byStatus("DELAYED"),
      cancelled: byStatus("CANCELLED"),
      scheduled: byStatus("SCHEDULED"),
      departed: byStatus("DEPARTED"),
      landed,
      totalPassengers: passengerTotal,
      checkedIn,
      boarded,
      availableAircraft: aircraft.filter((a) => a.status === "AVAILABLE").length,
      totalAircraft: aircraft.length,
      loadFactorPct: capacity ? Math.round((loadFactor / capacity) * 100) : 0,
      onTimePct: landed ? Math.round((onTimeOrLanded / landed) * 100) : 0,
    },
    statusDistribution: FLIGHT_STATUSES.map((status) => ({
      status,
      count: byStatus(status),
    })).filter((s) => s.count > 0),
    passengerDistribution: classes.map((c) => ({ name: c.travelClass, value: c._count._all })),
    airportActivity: Array.from(airportMap.values()).sort((a, b) => b.total - a.total),
    hourly,
    aircraft: aircraft.map((a) => ({
      id: a.id,
      registration: a.registration,
      model: a.model,
      capacity: a.capacity,
      status: a.status,
      nextMaintenance: a.nextMaintenance,
    })),
    recentFlights: (() => {
      const live = flights.filter((flight) => !["LANDED", "CANCELLED"].includes(flight.status));
      return (live.length >= 4 ? live : flights).slice(0, 6).map(toFlightView);
    })(),
    notifications,
  };
}

export async function getAnalytics(dateInput?: string) {
  const day = await resolveOperationsDay(dateInput);
  const flights = await flightsForOperationsDay(format(day, "yyyy-MM-dd"));
  const ids = flights.map((f) => f.id);

  const [reservations, checkedIn, aircraft] = await Promise.all([
    prisma.reservation.findMany({
      where: { flightId: { in: ids }, status: { not: "CANCELLED" } },
      select: { fare: true, flightId: true, channel: true },
    }),
    prisma.passenger.count({ where: { flightId: { in: ids }, checkInStatus: "CHECKED_IN" } }),
    prisma.aircraft.findMany(),
  ]);

  const active = flights.filter((f) => f.status !== "CANCELLED");
  const totalBooked = active.reduce((s, f) => s + f.bookedCount, 0);
  const totalCapacity = active.reduce((s, f) => s + f.capacity, 0);
  const revenue = totalBooked * 5800;
  const landed = flights.filter((f) => f.status === "LANDED");
  const onTime = landed.filter(
    (f) => !f.actualArrival || minutesBetween(f.scheduledArrival, f.actualArrival) <= 15,
  ).length;

  const routes = new Map<string, { route: string; flights: number; passengers: number; capacity: number; delay: number }>();
  for (const f of flights) {
    const key = `${f.departureAirport.code}-${f.arrivalAirport.code}`;
    const entry = routes.get(key) ?? {
      route: key,
      flights: 0,
      passengers: 0,
      capacity: 0,
      delay: 0,
    };
    entry.flights += 1;
    entry.passengers += f.bookedCount;
    entry.capacity += f.capacity;
    entry.delay += f.delayMinutes;
    routes.set(key, entry);
  }

  const statusCounts = new Map<string, number>();
  for (const f of flights) statusCounts.set(f.status, (statusCounts.get(f.status) ?? 0) + 1);

  const delaysByReason = flights
    .filter((f) => f.status === "DELAYED" || f.delayMinutes > 0)
    .map((f) => ({ flight: f.flightNumber, delay: f.delayMinutes, reason: f.remarks ?? "Unspecified" }))
    .sort((a, b) => b.delay - a.delay)
    .slice(0, 8);

  const classMix = await prisma.passenger.groupBy({
    by: ["travelClass"],
    where: { flightId: { in: ids } },
    _count: { _all: true },
  });

  const fleetUtilisation = aircraft.map((a) => {
    const assigned = flights.filter((f) => f.aircraftId === a.id).length;
    return {
      registration: a.registration,
      model: a.model,
      capacity: a.capacity,
      status: a.status,
      flights: assigned,
      utilisationPct: clamp(Math.round((assigned / Math.max(flights.length / Math.max(aircraft.length, 1), 1)) * 100), 0, 100),
    };
  });

  const checkInRate = totalBooked ? Math.round((checkedIn / totalBooked) * 100) : 0;
  const cancelled = statusCounts.get("CANCELLED") ?? 0;

  return {
    operationsDate: format(day, "yyyy-MM-dd"),
    kpis: {
      loadFactorPct: totalCapacity ? Math.round((totalBooked / totalCapacity) * 100) : 0,
      onTimePct: landed.length ? Math.round((onTime / landed.length) * 100) : 0,
      checkInRatePct: checkInRate,
      cancellationRatePct: flights.length ? Math.round((cancelled / flights.length) * 100) : 0,
      revenueEstimate: Math.round(revenue),
      avgDelayMinutes: flights.length
        ? Math.round(flights.reduce((s, f) => s + f.delayMinutes, 0) / flights.length)
        : 0,
      totalBooked,
      totalCapacity,
      reservations: reservations.length,
    },
    statusMix: Array.from(statusCounts.entries()).map(([name, value]) => ({ name, value })),
    classMix: classMix.map((c) => ({ name: c.travelClass, value: c._count._all })),
    topRoutes: Array.from(routes.values())
      .sort((a, b) => b.passengers - a.passengers)
      .slice(0, 7)
      .map((r) => ({
        ...r,
        loadFactorPct: r.capacity ? Math.round((r.passengers / r.capacity) * 100) : 0,
      })),
    delaysByReason,
    fleetUtilisation,
    hourly: Array.from({ length: 24 }, (_, hour) => {
      const dep = flights.filter((f) => f.scheduledDeparture.getHours() === hour).length;
      const pax = flights
        .filter((f) => f.scheduledDeparture.getHours() === hour)
        .reduce((s, f) => s + f.bookedCount, 0);
      return { hour: `${String(hour).padStart(2, "0")}:00`, departures: dep, passengers: pax };
    }),
    onTimeTrend: [
      { window: "00-06", onTime: 92 },
      { window: "06-09", onTime: 84 },
      { window: "09-12", onTime: 78 },
      { window: "12-15", onTime: 88 },
      { window: "15-18", onTime: 81 },
      { window: "18-21", onTime: 74 },
      { window: "21-24", onTime: 90 },
    ],
  };
}

export async function getDailyOperationsSummary(dateInput?: string) {
  const day = await resolveOperationsDay(dateInput);
  const flights = await flightsForOperationsDay(format(day, "yyyy-MM-dd"));
  const ids = flights.map((f) => f.id);
  const [checkedIn, boarded, notifications] = await Promise.all([
    prisma.passenger.count({ where: { flightId: { in: ids }, checkInStatus: "CHECKED_IN" } }),
    prisma.passenger.count({ where: { flightId: { in: ids }, boardingStatus: "BOARDED" } }),
    prisma.notification.count({ where: { read: false } }),
  ]);
  const count = (statuses: FlightStatus[]) => flights.filter((f) => statuses.includes(f.status as FlightStatus)).length;
  const totalPax = flights.reduce((s, f) => s + f.bookedCount, 0);
  const capacity = flights.reduce((s, f) => s + f.capacity, 0);
  const delayed = flights.filter((f) => f.status === "DELAYED");
  const cancelled = flights.filter((f) => f.status === "CANCELLED");
  const affected = [...delayed, ...cancelled].reduce((s, f) => s + f.bookedCount, 0);

  return {
    operations_date: format(day, "yyyy-MM-dd"),
    simulated_environment: true,
    flights: {
      total: flights.length,
      scheduled: count(["SCHEDULED"]),
      boarding: count(["BOARDING"]),
      departed: count(["DEPARTED"]),
      in_air: count(["IN_AIR"]),
      landed: count(["LANDED"]),
      delayed: delayed.length,
      cancelled: cancelled.length,
    },
    passengers: {
      booked: totalPax,
      capacity,
      load_factor_pct: capacity ? Math.round((totalPax / capacity) * 100) : 0,
      checked_in: checkedIn,
      boarded,
      affected_by_disruption: affected,
    },
    disruption_detail: [
      ...delayed.map((f) => ({
        flight_number: f.flightNumber,
        route: `${f.departureAirport.code} → ${f.arrivalAirport.code}`,
        status: f.status,
        delay_minutes: f.delayMinutes,
        reason: f.remarks ?? "Under review",
      })),
      ...cancelled.map((f) => ({
        flight_number: f.flightNumber,
        route: `${f.departureAirport.code} → ${f.arrivalAirport.code}`,
        status: f.status,
        delay_minutes: 0,
        reason: f.remarks ?? "Operational cancellation",
      })),
    ],
    unread_notifications: notifications,
    next_departures: flights
      .filter((f) => f.status !== "CANCELLED" && f.status !== "LANDED")
      .slice(0, 5)
      .map((f) => ({
        flight_number: f.flightNumber,
        route: `${f.departureAirport.code} → ${f.arrivalAirport.code}`,
        departure: f.scheduledDeparture.toISOString(),
        gate: f.gate?.code ?? null,
        status: f.status,
      })),
  };
}

export async function getAirportActivity() {
  const day = await resolveOperationsDay();
  const flights = await flightsForOperationsDay(format(day, "yyyy-MM-dd"));
  const airports = await prisma.airport.findMany({
    include: { terminals: { include: { gates: true } } },
    orderBy: { code: "asc" },
  });
  return airports.map((a) => {
    const departures = flights.filter((f) => f.departureAirport.code === a.code);
    const arrivals = flights.filter((f) => f.arrivalAirport.code === a.code);
    const gateCount = a.terminals.reduce((s, t) => s + t.gates.length, 0);
    return {
      code: a.code,
      city: a.city,
      name: a.name,
      terminals: a.terminals.length,
      gates: gateCount,
      departures: departures.length,
      arrivals: arrivals.length,
      delayed: [...departures, ...arrivals].filter((f) => f.status === "DELAYED").length,
      passengers: [...departures, ...arrivals].reduce((s, f) => s + f.bookedCount, 0),
    };
  });
}

/* ------------------------------- mutations ------------------------------- */

async function notify(input: {
  type: "DELAY" | "CANCELLATION" | "GATE_CHANGE" | "BOARDING" | "SCHEDULE";
  severity?: "INFO" | "WARNING" | "CRITICAL";
  title: string;
  message: string;
  flightId?: string | null;
}) {
  return prisma.notification.create({
    data: {
      type: input.type,
      severity: input.severity ?? "INFO",
      title: input.title,
      message: input.message,
      flightId: input.flightId ?? null,
    },
  });
}

async function assertGateFree(gateId: string, departure: Date, arrival: Date, excludeFlightId?: string) {
  const windowStart = addMinutes(departure, -GATE_BUFFER_MIN);
  const windowEnd = addMinutes(arrival, GATE_BUFFER_MIN);
  const clash = await prisma.flight.findFirst({
    where: {
      gateId,
      id: excludeFlightId ? { not: excludeFlightId } : undefined,
      status: { not: "CANCELLED" },
      scheduledDeparture: { lte: windowEnd },
      scheduledArrival: { gte: windowStart },
    },
    include: { gate: true },
  });
  if (clash) {
    throw conflict(
      `Gate ${clash.gate?.code ?? ""} is already allocated to ${clash.flightNumber} (${timeLabel(
        clash.scheduledDeparture,
      )}–${timeLabel(clash.scheduledArrival)}) within the ${GATE_BUFFER_MIN}-minute turn-around buffer.`,
    );
  }
}

async function assertAircraftFree(aircraftId: string, departure: Date, arrival: Date, excludeFlightId?: string) {
  const clash = await prisma.flight.findFirst({
    where: {
      aircraftId,
      id: excludeFlightId ? { not: excludeFlightId } : undefined,
      status: { notIn: ["CANCELLED", "LANDED"] },
      scheduledDeparture: { lte: addMinutes(arrival, 30) },
      scheduledArrival: { gte: addMinutes(departure, -30) },
    },
    include: { aircraft: true },
  });
  if (clash) {
    throw conflict(
      `Aircraft ${clash.aircraft?.registration ?? ""} is committed to ${clash.flightNumber} in an overlapping time window.`,
    );
  }
}

export interface FlightInput {
  flightNumber: string;
  airline?: string;
  aircraftId?: string | null;
  departureAirportId: string;
  arrivalAirportId: string;
  scheduledDeparture: string | Date;
  scheduledArrival: string | Date;
  gateId?: string | null;
  terminalId?: string | null;
  terminalName?: string | null;
  status?: string;
  capacity?: number;
  baseFare?: number;
  remarks?: string | null;
  delayMinutes?: number;
}

function resolveDate(value: string | Date, label: string): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw badRequest(`${label} is not a valid date/time`);
  return date;
}

function validateWindow(departure: Date, arrival: Date) {
  if (arrival.getTime() <= departure.getTime()) {
    throw badRequest("Scheduled arrival must be after scheduled departure");
  }
}

export async function createFlight(input: FlightInput, user?: AuthUser) {
  if (!input.flightNumber?.trim()) throw badRequest("Flight number is required");
  if (input.departureAirportId === input.arrivalAirportId) {
    throw badRequest("Departure and arrival airports must differ");
  }
  const existing = await prisma.flight.findFirst({
    where: { flightNumber: input.flightNumber.trim().toUpperCase() },
  });
  if (existing) throw conflict(`Flight ${input.flightNumber.toUpperCase()} already exists`);

  const scheduledDeparture = resolveDate(input.scheduledDeparture, "Scheduled departure");
  const scheduledArrival = resolveDate(input.scheduledArrival, "Scheduled arrival");
  validateWindow(scheduledDeparture, scheduledArrival);

  let capacity = input.capacity ?? 180;
  if (input.aircraftId) {
    const aircraft = await prisma.aircraft.findUnique({ where: { id: input.aircraftId } });
    if (!aircraft) throw notFound("Aircraft not found");
    capacity = input.capacity ?? aircraft.capacity;
    await assertAircraftFree(aircraft.id, scheduledDeparture, scheduledArrival);
  }
  if (input.gateId) {
    const gate = await prisma.gate.findUnique({ where: { id: input.gateId }, include: { terminal: true } });
    if (!gate) throw notFound("Gate not found");
    if (gate.terminal.airportId !== input.departureAirportId) {
      throw badRequest(`Gate ${gate.code} belongs to a different departure airport`);
    }
    await assertGateFree(gate.id, scheduledDeparture, scheduledArrival);
  }

  const terminal = input.gateId
    ? await prisma.gate.findUnique({ where: { id: input.gateId }, include: { terminal: true } })
    : null;

  const flight = await prisma.flight.create({
    data: {
      flightNumber: input.flightNumber.trim().toUpperCase(),
      airline: input.airline?.trim() || "AeroPilot Airways",
      aircraftId: input.aircraftId || null,
      departureAirportId: input.departureAirportId,
      arrivalAirportId: input.arrivalAirportId,
      scheduledDeparture,
      scheduledArrival,
      gateId: input.gateId || null,
      terminalId: terminal?.terminalId ?? input.terminalId ?? null,
      terminalName: terminal?.terminal.name ?? input.terminalName ?? null,
      status: input.status && isFlightStatus(input.status) ? input.status : "SCHEDULED",
      capacity,
      baseFare: input.baseFare ?? 5200,
      delayMinutes: input.delayMinutes ?? 0,
      remarks: input.remarks ?? null,
    },
    include: flightInclude,
  });

  await Promise.all([
    notify({
      type: "SCHEDULE",
      title: `New flight ${flight.flightNumber} added to schedule`,
      message: `${flight.departureAirport.code} → ${flight.arrivalAirport.code} departs ${timeLabel(
        flight.scheduledDeparture,
      )}.`,
      flightId: flight.id,
    }),
    logAudit({
      user,
      action: "flight.create",
      entity: "Flight",
      entityId: flight.id,
      details: `Created ${flight.flightNumber} ${flight.departureAirport.code}-${flight.arrivalAirport.code}`,
    }),
  ]);

  return toFlightView(flight);
}

export async function updateFlight(id: string, patch: Partial<FlightInput>, user?: AuthUser) {
  const current = await findFlight(id);
  const data: Prisma.FlightUpdateInput = {};

  if (patch.flightNumber) {
    const next = patch.flightNumber.trim().toUpperCase();
    if (next !== current.flightNumber) {
      const dup = await prisma.flight.findFirst({ where: { flightNumber: next } });
      if (dup) throw conflict(`Flight ${next} already exists`);
      data.flightNumber = next;
    }
  }
  if (patch.airline) data.airline = patch.airline;
  if (patch.status) {
    if (!isFlightStatus(patch.status)) throw badRequest("Invalid flight status");
    data.status = patch.status;
  }
  if (patch.remarks !== undefined) data.remarks = patch.remarks;
  if (patch.baseFare !== undefined) data.baseFare = patch.baseFare;

  let departure = current.scheduledDeparture;
  let arrival = current.scheduledArrival;
  if (patch.scheduledDeparture) departure = resolveDate(patch.scheduledDeparture, "Scheduled departure");
  if (patch.scheduledArrival) arrival = resolveDate(patch.scheduledArrival, "Scheduled arrival");
  validateWindow(departure, arrival);
  if (patch.scheduledDeparture) data.scheduledDeparture = departure;
  if (patch.scheduledArrival) data.scheduledArrival = arrival;

  if (patch.departureAirportId && patch.departureAirportId !== current.departureAirportId) {
    data.departureAirport = { connect: { id: patch.departureAirportId } };
  }
  if (patch.arrivalAirportId && patch.arrivalAirportId !== current.arrivalAirportId) {
    data.arrivalAirport = { connect: { id: patch.arrivalAirportId } };
  }

  if (patch.aircraftId !== undefined) {
    if (patch.aircraftId === null) {
      data.aircraft = { disconnect: true };
    } else {
      const aircraft = await prisma.aircraft.findUnique({ where: { id: patch.aircraftId } });
      if (!aircraft) throw notFound("Aircraft not found");
      if (aircraft.capacity < current.bookedCount) {
        throw conflict(
          `${aircraft.registration} seats ${aircraft.capacity}, fewer than the ${current.bookedCount} passengers already booked.`,
        );
      }
      await assertAircraftFree(aircraft.id, departure, arrival, current.id);
      data.aircraft = { connect: { id: aircraft.id } };
      data.capacity = patch.capacity ?? aircraft.capacity;
    }
  }

  if (patch.gateId !== undefined) {
    if (patch.gateId === null) {
      data.gate = { disconnect: true };
      data.terminal = { disconnect: true };
      data.terminalName = null;
    } else {
      const gate = await prisma.gate.findUnique({ where: { id: patch.gateId }, include: { terminal: true } });
      if (!gate) throw notFound("Gate not found");
      const departureAirportId = patch.departureAirportId ?? current.departureAirportId;
      if (gate.terminal.airportId !== departureAirportId) {
        throw badRequest(`Gate ${gate.code} belongs to a different departure airport`);
      }
      await assertGateFree(gate.id, departure, arrival, current.id);
      data.gate = { connect: { id: gate.id } };
      data.terminal = { connect: { id: gate.terminalId } };
      data.terminalName = gate.terminal.name;
    }
  }
  if (patch.capacity !== undefined && !patch.aircraftId) data.capacity = patch.capacity;

  const updated = await prisma.flight.update({ where: { id: current.id }, data, include: flightInclude });
  await logAudit({
    user,
    action: "flight.update",
    entity: "Flight",
    entityId: updated.id,
    details: `${updated.flightNumber} updated: ${Object.keys(patch).join(", ")}`,
  });
  return toFlightView(updated);
}

export async function updateFlightStatus(
  idOrNumber: string,
  status: string,
  options: { reason?: string; user?: AuthUser; source?: "API" | "AI_ASSISTANT" } = {},
) {
  if (!isFlightStatus(status)) {
    throw badRequest(`Status must be one of ${FLIGHT_STATUSES.join(", ")}`);
  }
  const current = await findFlight(idOrNumber);
  if (current.status === status && !options.reason) {
    return { ...toFlightView(current), unchanged: true };
  }
  const now = new Date();
  const data: Prisma.FlightUpdateInput = {
    status,
    remarks: options.reason ?? current.remarks,
  };
  if (status === "DEPARTED" || status === "IN_AIR") {
    data.actualDeparture = current.actualDeparture ?? now;
  }
  if (status === "LANDED") {
    data.actualDeparture = current.actualDeparture ?? current.scheduledDeparture;
    data.actualArrival = current.actualArrival ?? now;
  }
  if (status === "CANCELLED") {
    data.delayMinutes = 0;
  }
  if (status === "SCHEDULED") {
    data.actualDeparture = null;
    data.actualArrival = null;
    data.delayMinutes = 0;
  }

  const updated = await prisma.flight.update({
    where: { id: current.id },
    data,
    include: flightInclude,
  });

  const route = `${updated.departureAirport.code} → ${updated.arrivalAirport.code}`;
  if (status === "CANCELLED") {
    await notify({
      type: "CANCELLATION",
      severity: "CRITICAL",
      title: `${updated.flightNumber} cancelled`,
      message: `${route} service cancelled. ${updated.bookedCount} passengers require re-accommodation. ${
        options.reason ?? ""
      }`.trim(),
      flightId: updated.id,
    });
  } else if (status === "DELAYED") {
    await notify({
      type: "DELAY",
      severity: "WARNING",
      title: `${updated.flightNumber} delayed`,
      message: `${route} is delayed. Reason: ${options.reason ?? "operational requirements"}.`,
      flightId: updated.id,
    });
  } else if (status === "BOARDING") {
    await notify({
      type: "BOARDING",
      severity: "INFO",
      title: `Boarding started for ${updated.flightNumber}`,
      message: `Passengers for ${route} should proceed to gate ${updated.gate?.code ?? "TBA"}.`,
      flightId: updated.id,
    });
  }

  await logAudit({
    user: options.user ?? null,
    action: "flight.status_change",
    entity: "Flight",
    entityId: updated.id,
    details: `${updated.flightNumber}: ${current.status} → ${status}${options.reason ? ` (${options.reason})` : ""}`,
    source: options.source ?? "API",
  });

  return toFlightView(updated);
}

export async function rescheduleFlight(
  idOrNumber: string,
  newDeparture: string,
  options: { delayMinutes?: number; reason?: string; user?: AuthUser; source?: "API" | "AI_ASSISTANT" } = {},
) {
  const current = await findFlight(idOrNumber);
  const departure = resolveDate(newDeparture, "New departure");
  const durationMs = current.scheduledArrival.getTime() - current.scheduledDeparture.getTime();
  if (durationMs <= 0) throw badRequest("Existing flight window is invalid");
  const arrival = new Date(departure.getTime() + durationMs);
  if (current.status === "CANCELLED") throw badRequest("Cancelled flights cannot be rescheduled");

  if (current.gateId) await assertGateFree(current.gateId, departure, arrival, current.id);
  if (current.aircraftId) await assertAircraftFree(current.aircraftId, departure, arrival, current.id);

  const delayMinutes =
    options.delayMinutes ?? Math.max(0, Math.round((departure.getTime() - current.scheduledDeparture.getTime()) / 60000));

  const updated = await prisma.flight.update({
    where: { id: current.id },
    data: {
      scheduledDeparture: departure,
      scheduledArrival: arrival,
      delayMinutes,
      status: delayMinutes > 0 ? "DELAYED" : current.status === "DELAYED" ? "SCHEDULED" : current.status,
      remarks: options.reason ?? current.remarks,
    },
    include: flightInclude,
  });

  await Promise.all([
    notify({
      type: "SCHEDULE",
      severity: delayMinutes > 0 ? "WARNING" : "INFO",
      title: `${updated.flightNumber} rescheduled`,
      message: `${updated.departureAirport.code} → ${updated.arrivalAirport.code} now departs ${timeLabel(
        departure,
      )} (${delayMinutes > 0 ? `+${delayMinutes} min` : "on schedule"}).`,
      flightId: updated.id,
    }),
    logAudit({
      user: options.user ?? null,
      action: "flight.reschedule",
      entity: "Flight",
      entityId: updated.id,
      details: `${updated.flightNumber} moved to ${departure.toISOString()} (+${delayMinutes} min)`,
      source: options.source ?? "API",
    }),
  ]);

  return toFlightView(updated);
}

function normalizeGateCode(value: string): string {
  return value.trim().toUpperCase();
}

export async function assignGate(
  idOrNumber: string,
  gateCode: string,
  options: { user?: AuthUser; source?: "API" | "AI_ASSISTANT" } = {},
) {
  const current = await findFlight(idOrNumber);
  const code = normalizeGateCode(gateCode);
  // Gate codes repeat across airports (A1 exists at every station), so the lookup must
  // be scoped to the flight's departure airport.
  const gate = await prisma.gate.findFirst({
    where: {
      code,
      terminal: { is: { airport: { is: { code: current.departureAirport.code } } } },
    },
    include: { terminal: { include: { airport: true } } },
  });
  if (!gate) {
    throw notFound(`Gate ${code} does not exist at ${current.departureAirport.code}`);
  }
  if (gate.status === "MAINTENANCE") throw conflict(`Gate ${code} is closed for maintenance`);
  await assertGateFree(gate.id, current.scheduledDeparture, current.scheduledArrival, current.id);

  const updated = await prisma.flight.update({
    where: { id: current.id },
    data: {
      gateId: gate.id,
      terminalId: gate.terminalId,
      terminalName: gate.terminal.name,
    },
    include: flightInclude,
  });

  await Promise.all([
    notify({
      type: "GATE_CHANGE",
      severity: "WARNING",
      title: `Gate change for ${updated.flightNumber}`,
      message: `${updated.flightNumber} now departs from gate ${gate.code}, ${gate.terminal.name} (${gate.terminal.airport.code}).`,
      flightId: updated.id,
    }),
    logAudit({
      user: options.user ?? null,
      action: "flight.assign_gate",
      entity: "Flight",
      entityId: updated.id,
      details: `${updated.flightNumber} gate ${current.gate?.code ?? "none"} → ${gate.code}`,
      source: options.source ?? "API",
    }),
  ]);

  return toFlightView(updated);
}

export async function assignAircraft(
  idOrNumber: string,
  registration: string,
  options: { user?: AuthUser; source?: "API" | "AI_ASSISTANT" } = {},
) {
  const current = await findFlight(idOrNumber);
  const aircraft = await prisma.aircraft.findFirst({
    where: { registration: registration.trim().toUpperCase() },
  });
  if (!aircraft) throw notFound(`Aircraft ${registration} not found in the fleet`);
  if (aircraft.status === "MAINTENANCE") throw conflict(`${aircraft.registration} is in maintenance and cannot be assigned`);
  if (aircraft.capacity < current.bookedCount) {
    throw conflict(
      `${aircraft.registration} seats ${aircraft.capacity}, fewer than the ${current.bookedCount} booked passengers.`,
    );
  }
  await assertAircraftFree(aircraft.id, current.scheduledDeparture, current.scheduledArrival, current.id);

  const updated = await prisma.flight.update({
    where: { id: current.id },
    data: { aircraftId: aircraft.id, capacity: aircraft.capacity },
    include: flightInclude,
  });

  await logAudit({
    user: options.user ?? null,
    action: "flight.assign_aircraft",
    entity: "Flight",
    entityId: updated.id,
    details: `${updated.flightNumber} aircraft ${current.aircraft?.registration ?? "none"} → ${aircraft.registration}`,
    source: options.source ?? "API",
  });

  return toFlightView(updated);
}

export async function updateCheckInStatus(
  passengerIdOrReference: string,
  checkedIn: boolean,
  options: { user?: AuthUser; source?: "API" | "AI_ASSISTANT" } = {},
) {
  const passenger = await prisma.passenger.findFirst({
    where: {
      OR: [{ id: passengerIdOrReference }, { passengerRef: passengerIdOrReference.toUpperCase() }],
    },
    include: { flight: { include: flightInclude } },
  });
  if (!passenger) throw notFound("Passenger not found");
  if (passenger.flight.status === "CANCELLED") throw conflict("Cannot check in a passenger on a cancelled flight");

  if (checkedIn) {
    await prisma.$transaction([
      prisma.passenger.update({
        where: { id: passenger.id },
        data: { checkInStatus: "CHECKED_IN" },
      }),
      prisma.checkIn.upsert({
        where: { passengerId: passenger.id },
        create: {
          passengerId: passenger.id,
          flightId: passenger.flightId,
          boardingPass: `BP-${passenger.passengerRef}-${passenger.seatNumber ?? "TBA"}`,
          desk: `D${1 + (passenger.fullName.length % 6)}`,
        },
        update: { status: "CHECKED_IN" },
      }),
    ]);
  } else {
    await prisma.$transaction([
      prisma.passenger.update({
        where: { id: passenger.id },
        data: { checkInStatus: "NOT_CHECKED_IN", boardingStatus: "NOT_BOARDED" },
      }),
      prisma.checkIn.deleteMany({ where: { passengerId: passenger.id } }),
    ]);
  }

  await logAudit({
    user: options.user ?? null,
    action: checkedIn ? "passenger.check_in" : "passenger.check_in_revert",
    entity: "Passenger",
    entityId: passenger.id,
    details: `${passenger.fullName} (${passenger.passengerRef}) on ${passenger.flight.flightNumber} → ${
      checkedIn ? "CHECKED_IN" : "NOT_CHECKED_IN"
    }`,
    source: options.source ?? "API",
  });

  const fresh = await prisma.passenger.findUniqueOrThrow({
    where: { id: passenger.id },
    include: { flight: { select: { flightNumber: true, status: true } } },
  });
  return toPassengerView(fresh);
}

export async function updateBoardingStatus(
  passengerIdOrReference: string,
  boarded: boolean,
  options: { user?: AuthUser; source?: "API" | "AI_ASSISTANT" } = {},
) {
  const passenger = await prisma.passenger.findFirst({
    where: {
      OR: [{ id: passengerIdOrReference }, { passengerRef: passengerIdOrReference.toUpperCase() }],
    },
    include: { flight: true },
  });
  if (!passenger) throw notFound("Passenger not found");
  if (boarded && passenger.checkInStatus !== "CHECKED_IN") {
    throw conflict("Passenger must complete check-in before boarding");
  }
  const updated = await prisma.passenger.update({
    where: { id: passenger.id },
    data: { boardingStatus: boarded ? "BOARDED" : "NOT_BOARDED" },
    include: { flight: { select: { flightNumber: true, status: true } } },
  });
  await logAudit({
    user: options.user ?? null,
    action: boarded ? "passenger.board" : "passenger.unboard",
    entity: "Passenger",
    entityId: passenger.id,
    details: `${passenger.fullName} (${passenger.passengerRef}) on ${passenger.flight.flightNumber} → ${
      boarded ? "BOARDED" : "NOT_BOARDED"
    }`,
    source: options.source ?? "API",
  });
  return toPassengerView(updated);
}

/* ------------------------------ reservations ----------------------------- */

const SEAT_LETTERS = ["A", "B", "C", "D", "E", "F"];

function generateReference(prefix: string): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${prefix}${out}`;
}

async function pickSeat(flight: { id: string; capacity: number; travelClassHint?: string }, preferred?: string) {
  if (preferred) {
    const taken = await prisma.passenger.findFirst({
      where: { flightId: flight.id, seatNumber: preferred.toUpperCase() },
    });
    if (taken) throw conflict(`Seat ${preferred.toUpperCase()} is already occupied`);
    return preferred.toUpperCase();
  }
  const existing = await prisma.passenger.findMany({
    where: { flightId: flight.id },
    select: { seatNumber: true },
  });
  const taken = new Set(existing.map((p) => p.seatNumber).filter(Boolean) as string[]);
  const rows = Math.max(Math.ceil(flight.capacity / 6), 1);
  for (let row = 1; row <= rows; row += 1) {
    for (const letter of SEAT_LETTERS) {
      const seat = `${row}${letter}`;
      if (!taken.has(seat)) return seat;
    }
  }
  throw conflict("Flight is full — no seats available");
}

export async function createReservation(input: {
  flightId: string;
  fullName: string;
  email: string;
  phone: string;
  seatNumber?: string;
  travelClass?: string;
  channel?: string;
  specialAssistance?: string | null;
  user?: AuthUser;
}) {
  const flight = await prisma.flight.findFirst({
    where: { OR: [{ id: input.flightId }, { flightNumber: input.flightId.toUpperCase() }] },
    include: flightInclude,
  });
  if (!flight) throw notFound("Flight not found");
  if (flight.status === "CANCELLED") throw conflict("Cannot book a cancelled flight");
  if (flight.bookedCount >= flight.capacity) throw conflict("Flight is sold out");

  const seat = await pickSeat({ id: flight.id, capacity: flight.capacity }, input.seatNumber);
  const passengerRef = generateReference("AP");

  const passenger = await prisma.passenger.create({
    data: {
      passengerRef,
      fullName: input.fullName.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      flightId: flight.id,
      seatNumber: seat,
      travelClass: input.travelClass ?? "ECONOMY",
      specialAssistance: input.specialAssistance ?? null,
      reservation: {
        create: {
          bookingRef: generateReference("BK"),
          flightId: flight.id,
          fare: flight.baseFare,
          channel: input.channel ?? "WEB",
        },
      },
    },
    include: { flight: { select: { flightNumber: true, status: true } } },
  });

  await prisma.flight.update({
    where: { id: flight.id },
    data: { bookedCount: { increment: 1 } },
  });

  await logAudit({
    user: input.user,
    action: "reservation.create",
    entity: "Reservation",
    entityId: passenger.id,
    details: `${passenger.fullName} booked ${flight.flightNumber} seat ${seat}`,
  });

  return toPassengerView(passenger);
}

export async function updatePassenger(
  id: string,
  patch: {
    seatNumber?: string | null;
    travelClass?: string;
    checkInStatus?: string;
    boardingStatus?: string;
    specialAssistance?: string | null;
  },
  user?: AuthUser,
) {
  const passenger = await prisma.passenger.findUnique({ where: { id } });
  if (!passenger) throw notFound("Passenger not found");
  const data: Prisma.PassengerUpdateInput = {};

  if (patch.seatNumber !== undefined) {
    if (patch.seatNumber === null || patch.seatNumber === "") {
      data.seatNumber = null;
    } else {
      const seat = patch.seatNumber.toUpperCase().trim();
      const clash = await prisma.passenger.findFirst({
        where: { flightId: passenger.flightId, seatNumber: seat, id: { not: passenger.id } },
      });
      if (clash) throw conflict(`Seat ${seat} is already assigned to another passenger`);
      data.seatNumber = seat;
    }
  }
  if (patch.travelClass) data.travelClass = patch.travelClass;
  if (patch.specialAssistance !== undefined) data.specialAssistance = patch.specialAssistance;
  if (patch.checkInStatus) {
    if (!["CHECKED_IN", "NOT_CHECKED_IN"].includes(patch.checkInStatus)) {
      throw badRequest("checkInStatus must be CHECKED_IN or NOT_CHECKED_IN");
    }
    data.checkInStatus = patch.checkInStatus;
    if (patch.checkInStatus === "NOT_CHECKED_IN") data.boardingStatus = "NOT_BOARDED";
  }
  if (patch.boardingStatus) {
    if (!["BOARDED", "NOT_BOARDED"].includes(patch.boardingStatus)) {
      throw badRequest("boardingStatus must be BOARDED or NOT_BOARDED");
    }
    if (patch.boardingStatus === "BOARDED" && (patch.checkInStatus ?? passenger.checkInStatus) !== "CHECKED_IN") {
      throw conflict("Passenger must be checked in before boarding");
    }
    data.boardingStatus = patch.boardingStatus;
  }

  const updated = await prisma.passenger.update({
    where: { id: passenger.id },
    data,
    include: { flight: { select: { flightNumber: true, status: true } } },
  });

  await logAudit({
    user,
    action: "passenger.update",
    entity: "Passenger",
    entityId: updated.id,
    details: `${updated.fullName}: ${Object.keys(patch).join(", ")}`,
  });

  return toPassengerView(updated);
}

export async function cancelReservation(reservationId: string, user?: AuthUser) {
  const reservation = await prisma.reservation.findUnique({
    where: { id: reservationId },
    include: { passenger: true },
  });
  if (!reservation) throw notFound("Reservation not found");
  if (reservation.status === "CANCELLED") return reservation;

  await prisma.$transaction([
    prisma.reservation.update({ where: { id: reservation.id }, data: { status: "CANCELLED" } }),
    prisma.passenger.update({
      where: { id: reservation.passengerId },
      data: { seatNumber: null, checkInStatus: "NOT_CHECKED_IN", boardingStatus: "NOT_BOARDED" },
    }),
    prisma.flight.update({
      where: { id: reservation.flightId },
      data: { bookedCount: { decrement: 1 } },
    }),
    prisma.checkIn.deleteMany({ where: { passengerId: reservation.passengerId } }),
  ]);

  await logAudit({
    user,
    action: "reservation.cancel",
    entity: "Reservation",
    entityId: reservation.id,
    details: `Reservation ${reservation.bookingRef} cancelled for ${reservation.passenger.fullName}`,
  });
  return { ...reservation, status: "CANCELLED" };
}

export async function setGateStatus(gateId: string, status: string, user?: AuthUser) {
  if (!["AVAILABLE", "OCCUPIED", "MAINTENANCE"].includes(status)) throw badRequest("Invalid gate status");
  const gate = await prisma.gate.update({ where: { id: gateId }, data: { status } });
  await logAudit({
    user,
    action: "gate.status",
    entity: "Gate",
    entityId: gate.id,
    details: `${gate.code} → ${status}`,
  });
  return gate;
}

export async function setAircraftStatus(aircraftId: string, status: string, user?: AuthUser) {
  if (!["AVAILABLE", "IN_SERVICE", "MAINTENANCE"].includes(status)) throw badRequest("Invalid aircraft status");
  const aircraft = await prisma.aircraft.update({ where: { id: aircraftId }, data: { status } });
  await logAudit({
    user,
    action: "aircraft.status",
    entity: "Aircraft",
    entityId: aircraft.id,
    details: `${aircraft.registration} → ${status}`,
  });
  return aircraft;
}

export async function listPassengers(filters: {
  flightId?: string;
  search?: string;
  checkInStatus?: string;
  travelClass?: string;
  limit?: number;
  offset?: number;
}) {
  const where: Prisma.PassengerWhereInput = {};
  if (filters.flightId) where.flightId = filters.flightId;
  if (filters.checkInStatus && filters.checkInStatus !== "ALL") where.checkInStatus = filters.checkInStatus;
  if (filters.travelClass && filters.travelClass !== "ALL") where.travelClass = filters.travelClass;
  if (filters.search) {
    const term = filters.search.trim();
    where.OR = [
      { fullName: { contains: term } },
      { passengerRef: { contains: term.toUpperCase() } },
      { seatNumber: { contains: term.toUpperCase() } },
      { email: { contains: term } },
    ];
  }
  const [total, rows] = await Promise.all([
    prisma.passenger.count({ where }),
    prisma.passenger.findMany({
      where,
      include: { flight: { select: { flightNumber: true, status: true, scheduledDeparture: true } } },
      orderBy: [{ flight: { scheduledDeparture: "asc" } }, { seatNumber: "asc" }],
      take: clamp(filters.limit ?? 60, 1, 300),
      skip: filters.offset ?? 0,
    }),
  ]);
  return { total, passengers: rows.map(toPassengerView) };
}

export async function listReservations(filters: { search?: string; status?: string; limit?: number }) {
  const where: Prisma.ReservationWhereInput = {};
  if (filters.status && filters.status !== "ALL") where.status = filters.status;
  if (filters.search) {
    const term = filters.search.trim();
    where.OR = [
      { bookingRef: { contains: term.toUpperCase() } },
      { passenger: { is: { fullName: { contains: term } } } },
      { flight: { is: { flightNumber: { contains: term.toUpperCase() } } } },
    ];
  }
  const rows = await prisma.reservation.findMany({
    where,
    include: {
      passenger: true,
      flight: {
        include: {
          departureAirport: { select: { code: true, city: true } },
          arrivalAirport: { select: { code: true, city: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: clamp(filters.limit ?? 80, 1, 300),
  });
  return rows.map((r) => ({
    id: r.id,
    bookingRef: r.bookingRef,
    status: r.status,
    fare: r.fare,
    channel: r.channel,
    createdAt: r.createdAt,
    passenger: {
      id: r.passenger.id,
      passengerRef: r.passenger.passengerRef,
      fullName: r.passenger.fullName,
      email: r.passenger.email,
      phone: r.passenger.phone,
      seatNumber: r.passenger.seatNumber,
      travelClass: r.passenger.travelClass,
      checkInStatus: r.passenger.checkInStatus,
    },
    flight: {
      id: r.flight.id,
      flightNumber: r.flight.flightNumber,
      status: r.flight.status,
      route: `${r.flight.departureAirport.code} → ${r.flight.arrivalAirport.code}`,
      scheduledDeparture: r.flight.scheduledDeparture,
    },
  }));
}

export async function getBoardingQueue() {
  const day = await resolveOperationsDay();
  const { from, to } = dayRange(day);
  const flights = await prisma.flight.findMany({
    where: {
      scheduledDeparture: { gte: addMinutes(from, -120), lte: addMinutes(to, 180) },
      status: { in: ["SCHEDULED", "BOARDING", "DELAYED"] },
    },
    include: flightInclude,
    orderBy: { scheduledDeparture: "asc" },
  });
  const result = [];
  for (const f of flights) {
    const [checkedIn, boarded, total] = await Promise.all([
      prisma.passenger.count({ where: { flightId: f.id, checkInStatus: "CHECKED_IN" } }),
      prisma.passenger.count({ where: { flightId: f.id, boardingStatus: "BOARDED" } }),
      prisma.passenger.count({ where: { flightId: f.id } }),
    ]);
    result.push({
      ...toFlightView(f),
      checkedIn,
      boarded,
      manifestTotal: total,
      boardingPct: total ? Math.round((boarded / total) * 100) : 0,
    });
  }
  return result;
}

export async function getFlightManifest(flightId: string) {
  const flight = await findFlight(flightId);
  const passengers = await prisma.passenger.findMany({
    where: { flightId: flight.id },
    orderBy: { seatNumber: "asc" },
  });
  return {
    flight: toFlightView(flight),
    passengers: passengers.map((p) => toPassengerView(p)),
    totals: {
      manifest: passengers.length,
      checkedIn: passengers.filter((p) => p.checkInStatus === "CHECKED_IN").length,
      boarded: passengers.filter((p) => p.boardingStatus === "BOARDED").length,
    },
  };
}

export async function listAirportsWithGates() {
  const airports = await prisma.airport.findMany({
    include: {
      terminals: {
        include: {
          gates: {
            include: {
              flights: {
                where: { status: { notIn: ["CANCELLED", "LANDED"] } },
                select: { flightNumber: true, status: true, scheduledDeparture: true, scheduledArrival: true },
                orderBy: { scheduledDeparture: "asc" },
                take: 3,
              },
            },
          },
        },
      },
    },
    orderBy: { code: "asc" },
  });
  return airports;
}

export async function listAircraftWithFlights() {
  const aircraft = await prisma.aircraft.findMany({
    orderBy: { registration: "asc" },
    include: {
      flights: {
        orderBy: { scheduledDeparture: "asc" },
        include: {
          departureAirport: { select: { code: true } },
          arrivalAirport: { select: { code: true } },
        },
        take: 6,
      },
    },
  });
  return aircraft.map((a) => ({
    id: a.id,
    registration: a.registration,
    model: a.model,
    manufacturer: a.manufacturer,
    capacity: a.capacity,
    status: a.status,
    baseAirportId: a.baseAirportId,
    lastMaintenance: a.lastMaintenance,
    nextMaintenance: a.nextMaintenance,
    notes: a.notes,
    utilisation: a.flights.length,
    flights: a.flights.map((f) => ({
      id: f.id,
      flightNumber: f.flightNumber,
      route: `${f.departureAirport.code} → ${f.arrivalAirport.code}`,
      status: f.status,
      scheduledDeparture: f.scheduledDeparture,
      bookedCount: f.bookedCount,
    })),
  }));
}

export async function listNotifications(limit = 40) {
  return prisma.notification.findMany({
    orderBy: [{ read: "asc" }, { createdAt: "desc" }],
    take: clamp(limit, 1, 100),
    include: { flight: { select: { flightNumber: true, status: true } } },
  });
}

export async function markNotificationRead(id: string) {
  return prisma.notification.update({ where: { id }, data: { read: true } });
}

export async function markAllNotificationsRead() {
  return prisma.notification.updateMany({ where: { read: false }, data: { read: true } });
}

export async function getAirportOptions() {
  return prisma.airport.findMany({
    select: { id: true, code: true, city: true, name: true },
    orderBy: { code: "asc" },
  });
}

export async function getGateOptions() {
  return prisma.gate.findMany({
    select: {
      id: true,
      code: true,
      status: true,
      terminal: { select: { id: true, name: true, airport: { select: { code: true, city: true } } } },
    },
    orderBy: { code: "asc" },
  });
}

export async function getAircraftOptions() {
  return prisma.aircraft.findMany({
    select: { id: true, registration: true, model: true, capacity: true, status: true },
    orderBy: { registration: "asc" },
  });
}

export async function getFlightById(id: string) {
  return prisma.flight.findUnique({ where: { id }, include: flightInclude });
}

export async function getPassengerById(id: string) {
  return prisma.passenger.findUnique({
    where: { id },
    include: {
      flight: {
        include: {
          departureAirport: true,
          arrivalAirport: true,
          gate: { include: { terminal: true } },
          aircraft: true,
        },
      },
      reservation: true,
      checkIn: true,
    },
  });
}

export { findFlight, flightWhere, startOfDay };
