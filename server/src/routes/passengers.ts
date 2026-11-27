import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../lib/auth";
import { asyncHandler, notFound } from "../lib/http";
import {
  getFlightManifest,
  getPassengerById,
  listPassengers,
  updateBoardingStatus,
  updateCheckInStatus,
  updatePassenger,
} from "../lib/operations";
import { TRAVEL_CLASSES } from "../lib/time";

export const passengersRouter = Router();
passengersRouter.use(requireAuth);

passengersRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = z
      .object({
        flightId: z.string().optional(),
        search: z.string().optional(),
        checkInStatus: z.string().optional(),
        travelClass: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(300).optional(),
        offset: z.coerce.number().int().min(0).optional(),
      })
      .parse(req.query);
    res.json(await listPassengers(query));
  }),
);

passengersRouter.get(
  "/manifest/:flightId",
  asyncHandler(async (req, res) => {
    res.json(await getFlightManifest(req.params.flightId));
  }),
);

passengersRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const passenger = await getPassengerById(req.params.id);
    if (!passenger) throw notFound("Passenger not found");
    res.json({ passenger });
  }),
);

passengersRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const patch = z
      .object({
        seatNumber: z.string().max(6).nullable().optional(),
        travelClass: z.enum(TRAVEL_CLASSES).optional(),
        checkInStatus: z.enum(["CHECKED_IN", "NOT_CHECKED_IN"]).optional(),
        boardingStatus: z.enum(["BOARDED", "NOT_BOARDED"]).optional(),
        specialAssistance: z.string().max(120).nullable().optional(),
      })
      .parse(req.body);
    const passenger = await updatePassenger(req.params.id, patch, req.user);
    res.json({ passenger });
  }),
);

passengersRouter.post(
  "/:id/checkin",
  asyncHandler(async (req, res) => {
    const { checkedIn } = z.object({ checkedIn: z.boolean() }).parse(req.body);
    const passenger = await updateCheckInStatus(req.params.id, checkedIn, {
      user: req.user,
      source: "API",
    });
    res.json({ passenger });
  }),
);

passengersRouter.post(
  "/:id/boarding",
  asyncHandler(async (req, res) => {
    const { boarded } = z.object({ boarded: z.boolean() }).parse(req.body);
    const passenger = await updateBoardingStatus(req.params.id, boarded, {
      user: req.user,
      source: "API",
    });
    res.json({ passenger });
  }),
);
