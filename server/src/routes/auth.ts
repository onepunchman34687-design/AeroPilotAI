import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { hashPassword, requireAuth, requireRole, signToken, verifyPassword } from "../lib/auth";
import { asyncHandler, HttpError } from "../lib/http";
import { logAudit } from "../lib/audit";

export const authRouter = Router();

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = z
      .object({ email: z.string().email("Enter a valid email address"), password: z.string().min(1) })
      .parse(req.body);

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user || !user.active || !verifyPassword(password, user.passwordHash)) {
      throw new HttpError(401, "Invalid email or password");
    }
    const authUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as "ADMIN" | "OPS",
    };
    res.json({ token: signToken(authUser), user: authUser });
  }),
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user || !user.active) throw new HttpError(401, "Account is not active");
    res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  }),
);

authRouter.patch(
  "/password",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = z
      .object({
        currentPassword: z.string().min(1),
        newPassword: z
          .string()
          .min(10, "Use at least 10 characters")
          .regex(/[A-Z]/, "Include an uppercase letter")
          .regex(/[a-z]/, "Include a lowercase letter")
          .regex(/[0-9]/, "Include a number"),
      })
      .parse(req.body);

    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
      throw new HttpError(401, "Current password is incorrect");
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(newPassword) },
    });
    await logAudit({
      user: req.user,
      action: "auth.password_change",
      entity: "User",
      entityId: user.id,
      details: "Password updated",
    });
    res.json({ ok: true });
  }),
);

authRouter.get(
  "/users",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });
    res.json({ users });
  }),
);
