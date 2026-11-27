import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../lib/auth";
import { asyncHandler } from "../lib/http";
import {
  getAnalytics,
  getOverview,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../lib/operations";
import { listAuditLogs } from "../lib/audit";

export const opsRouter = Router();

opsRouter.get(
  "/overview",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { date } = z.object({ date: z.string().optional() }).parse(req.query);
    res.json(await getOverview(date));
  }),
);

opsRouter.get(
  "/analytics",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { date } = z.object({ date: z.string().optional() }).parse(req.query);
    res.json(await getAnalytics(date));
  }),
);

opsRouter.get(
  "/notifications",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { limit } = z.object({ limit: z.coerce.number().int().min(1).max(100).optional() }).parse(req.query);
    const notifications = await listNotifications(limit ?? 40);
    res.json({
      notifications,
      unread: notifications.filter((n) => !n.read).length,
    });
  }),
);

opsRouter.patch(
  "/notifications/:id/read",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ notification: await markNotificationRead(req.params.id) });
  }),
);

opsRouter.post(
  "/notifications/read-all",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const result = await markAllNotificationsRead();
    res.json({ updated: result.count });
  }),
);

opsRouter.get(
  "/audit-logs",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req, res) => {
    const { limit } = z.object({ limit: z.coerce.number().int().min(1).max(200).optional() }).parse(req.query);
    res.json({ logs: await listAuditLogs(limit ?? 60) });
  }),
);
