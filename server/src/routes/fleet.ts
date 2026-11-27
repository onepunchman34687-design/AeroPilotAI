import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../lib/auth";
import { asyncHandler } from "../lib/http";
import {
  getAirportActivity,
  getBoardingQueue,
  listAircraftWithFlights,
  listAirportsWithGates,
  setAircraftStatus,
  setGateStatus,
} from "../lib/operations";

export const fleetRouter = Router();

fleetRouter.get(
  "/aircraft",
  requireAuth,
  asyncHandler(async (_req, res) => {
    res.json({ aircraft: await listAircraftWithFlights() });
  }),
);

fleetRouter.patch(
  "/aircraft/:id/status",
  requireAuth,
  requireRole("ADMIN", "OPS"),
  asyncHandler(async (req, res) => {
    const { status } = z
      .object({ status: z.enum(["AVAILABLE", "IN_SERVICE", "MAINTENANCE"]) })
      .parse(req.body);
    res.json({ aircraft: await setAircraftStatus(req.params.id, status, req.user) });
  }),
);

fleetRouter.get(
  "/airports",
  requireAuth,
  asyncHandler(async (_req, res) => {
    res.json({ airports: await listAirportsWithGates() });
  }),
);

fleetRouter.get(
  "/airports/activity",
  requireAuth,
  asyncHandler(async (_req, res) => {
    res.json({ activity: await getAirportActivity() });
  }),
);

fleetRouter.patch(
  "/gates/:id/status",
  requireAuth,
  requireRole("ADMIN", "OPS"),
  asyncHandler(async (req, res) => {
    const { status } = z
      .object({ status: z.enum(["AVAILABLE", "OCCUPIED", "MAINTENANCE"]) })
      .parse(req.body);
    res.json({ gate: await setGateStatus(req.params.id, status, req.user) });
  }),
);

fleetRouter.get(
  "/boarding-queue",
  requireAuth,
  asyncHandler(async (_req, res) => {
    res.json({ flights: await getBoardingQueue() });
  }),
);
