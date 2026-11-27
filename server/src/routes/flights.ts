import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../lib/auth";
import { asyncHandler, badRequest, forbidden } from "../lib/http";
import {
  createFlight,
  getAircraftOptions,
  getAirportOptions,
  getFlightDetails,
  getGateOptions,
  listFlights,
  updateFlight,
  updateFlightStatus,
  rescheduleFlight,
  assignGate,
  assignAircraft,
} from "../lib/operations";
import { FLIGHT_STATUSES } from "../lib/time";

export const flightsRouter = Router();

flightsRouter.use(requireAuth);

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .optional();

flightsRouter.get(
  "/options",
  asyncHandler(async (_req, res) => {
    const [airports, gates, aircraft] = await Promise.all([
      getAirportOptions(),
      getGateOptions(),
      getAircraftOptions(),
    ]);
    res.json({ airports, gates, aircraft, statuses: FLIGHT_STATUSES });
  }),
);

flightsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = z
      .object({
        date: dateString,
        status: z.string().optional(),
        departure: z.string().optional(),
        arrival: z.string().optional(),
        search: z.string().optional(),
        aircraftId: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(300).optional(),
      })
      .parse(req.query);
    const flights = await listFlights(query);
    res.json({ flights });
  }),
);

flightsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const detail = await getFlightDetails(req.params.id, false);
    res.json(detail);
  }),
);

const flightBase = z.object({
  flightNumber: z.string().min(3).max(12),
  airline: z.string().min(1).max(60).optional(),
  aircraftId: z.string().nullable().optional(),
  departureAirportId: z.string().min(1),
  arrivalAirportId: z.string().min(1),
  scheduledDeparture: z.string().min(1),
  scheduledArrival: z.string().min(1),
  gateId: z.string().nullable().optional(),
  status: z.enum(FLIGHT_STATUSES).optional(),
  capacity: z.coerce.number().int().min(20).max(600).optional(),
  baseFare: z.coerce.number().min(0).max(200000).optional(),
  remarks: z.string().max(400).nullable().optional(),
});

const flightPayload = flightBase.refine(
  (value) =>
    !value.departureAirportId ||
    !value.arrivalAirportId ||
    value.departureAirportId !== value.arrivalAirportId,
  {
    message: "Departure and arrival airports must differ",
    path: ["arrivalAirportId"],
  },
);

flightsRouter.post(
  "/",
  requireRole("ADMIN"),
  asyncHandler(async (req, res) => {
    const payload = flightPayload.parse(req.body);
    const flight = await createFlight(payload, req.user);
    res.status(201).json({ flight });
  }),
);

flightsRouter.patch(
  "/:id",
  requireRole("ADMIN"),
  asyncHandler(async (req, res) => {
    const payload = flightBase.partial().parse(req.body);
    const flight = await updateFlight(req.params.id, payload, req.user);
    res.json({ flight });
  }),
);

flightsRouter.patch(
  "/:id/status",
  asyncHandler(async (req, res) => {
    const { status, reason } = z
      .object({
        status: z.enum(FLIGHT_STATUSES),
        reason: z.string().max(300).optional(),
      })
      .parse(req.body);

    if (status === "CANCELLED" && req.user?.role !== "ADMIN") {
      throw forbidden("Cancelling a flight requires ADMIN privileges");
    }
    const flight = await updateFlightStatus(req.params.id, status, {
      reason,
      user: req.user,
      source: "API",
    });
    res.json({ flight });
  }),
);

flightsRouter.post(
  "/:id/reschedule",
  requireRole("ADMIN"),
  asyncHandler(async (req, res) => {
    const { scheduledDeparture, delayMinutes, reason } = z
      .object({
        scheduledDeparture: z.string().min(1),
        delayMinutes: z.coerce.number().int().min(0).max(2880).optional(),
        reason: z.string().max(300).optional(),
      })
      .parse(req.body);
    if (Number.isNaN(new Date(scheduledDeparture).getTime())) {
      throw badRequest("scheduledDeparture must be a valid date/time");
    }
    const flight = await rescheduleFlight(req.params.id, scheduledDeparture, {
      delayMinutes,
      reason,
      user: req.user,
      source: "API",
    });
    res.json({ flight });
  }),
);

flightsRouter.post(
  "/:id/gate",
  asyncHandler(async (req, res) => {
    const { gateCode } = z.object({ gateCode: z.string().min(1).max(10) }).parse(req.body);
    const flight = await assignGate(req.params.id, gateCode, { user: req.user, source: "API" });
    res.json({ flight });
  }),
);

flightsRouter.post(
  "/:id/aircraft",
  requireRole("ADMIN"),
  asyncHandler(async (req, res) => {
    const { registration } = z.object({ registration: z.string().min(3).max(16) }).parse(req.body);
    const flight = await assignAircraft(req.params.id, registration, { user: req.user, source: "API" });
    res.json({ flight });
  }),
);
