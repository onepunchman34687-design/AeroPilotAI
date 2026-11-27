import { endOfDay, format, parseISO, startOfDay } from "date-fns";
import { prisma } from "./prisma";

export const FLIGHT_STATUSES = [
  "SCHEDULED",
  "BOARDING",
  "DEPARTED",
  "IN_AIR",
  "LANDED",
  "DELAYED",
  "CANCELLED",
] as const;

export type FlightStatus = (typeof FLIGHT_STATUSES)[number];

export const TRAVEL_CLASSES = ["ECONOMY", "PREMIUM", "BUSINESS"] as const;

export function isFlightStatus(value: unknown): value is FlightStatus {
  return typeof value === "string" && (FLIGHT_STATUSES as readonly string[]).includes(value);
}

export function parseDateInput(value: string | undefined | null, endOf = false): Date | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return undefined;
    return parsed;
  }
  const base = parseISO(trimmed);
  if (Number.isNaN(base.getTime())) return undefined;
  return endOf ? endOfDay(base) : startOfDay(base);
}

export function dayRange(date?: Date): { from: Date; to: Date } {
  const base = date ?? new Date();
  return { from: startOfDay(base), to: endOfDay(base) };
}

/**
 * The demo dataset is seeded for a single operations day. If the database has no
 * flights on the current calendar day (for example a seed was run yesterday), the
 * app falls back to the most recent day that has flights so the dashboard is never
 * empty. The resolved day is returned to the UI as `operationsDate`.
 */
export async function resolveOperationsDay(requested?: string): Promise<Date> {
  if (requested) {
    const parsed = parseDateInput(requested);
    if (parsed) return parsed;
  }
  const { from, to } = dayRange();
  const todayCount = await prisma.flight.count({
    where: { scheduledDeparture: { gte: from, lte: to } },
  });
  if (todayCount > 0) return from;

  const latest = await prisma.flight.findFirst({
    orderBy: { scheduledDeparture: "desc" },
    select: { scheduledDeparture: true },
  });
  return latest ? startOfDay(latest.scheduledDeparture) : from;
}

export function isoDay(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function timeLabel(date: Date): string {
  return format(date, "HH:mm");
}

export function shortDate(date: Date): string {
  return format(date, "dd MMM yyyy");
}

export function minutesBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 60000);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function asDate(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}
