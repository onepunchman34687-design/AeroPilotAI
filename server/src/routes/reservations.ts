import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../lib/auth";
import { asyncHandler } from "../lib/http";
import { cancelReservation, createReservation, listReservations } from "../lib/operations";
import { TRAVEL_CLASSES } from "../lib/time";

export const reservationsRouter = Router();
reservationsRouter.use(requireAuth);

reservationsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = z
      .object({
        search: z.string().optional(),
        status: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(300).optional(),
      })
      .parse(req.query);
    res.json({ reservations: await listReservations(query) });
  }),
);

reservationsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const payload = z
      .object({
        flightId: z.string().min(1),
        fullName: z.string().min(2).max(80),
        email: z.string().email(),
        phone: z.string().min(6).max(24),
        seatNumber: z.string().max(6).optional(),
        travelClass: z.enum(TRAVEL_CLASSES).optional(),
        channel: z.enum(["WEB", "APP", "COUNTER", "AGENT"]).optional(),
        specialAssistance: z.string().max(120).nullable().optional(),
      })
      .parse(req.body);
    const passenger = await createReservation({ ...payload, user: req.user });
    res.status(201).json({ passenger });
  }),
);

reservationsRouter.post(
  "/:id/cancel",
  requireRole("ADMIN", "OPS"),
  asyncHandler(async (req, res) => {
    const reservation = await cancelReservation(req.params.id, req.user);
    res.json({ reservation });
  }),
);
