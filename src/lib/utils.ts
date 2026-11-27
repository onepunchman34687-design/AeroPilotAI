import clsx, { type ClassValue } from "clsx";
import { differenceInMinutes, format, isToday, parseISO } from "date-fns";
import type { FlightStatus } from "./types";

export function cn(...values: ClassValue[]): string {
  return clsx(values);
}

export const STATUS_META: Record<
  FlightStatus,
  { label: string; className: string; dot: string; chart: string }
> = {
  SCHEDULED: {
    label: "Scheduled",
    className: "border-slate-500/30 bg-slate-500/10 text-slate-300",
    dot: "bg-slate-400",
    chart: "rgb(var(--c-slate-400))",
  },
  BOARDING: {
    label: "Boarding",
    className: "border-cyanx-500/40 bg-cyanx-500/12 text-cyanx-400",
    dot: "bg-cyanx-400",
    chart: "rgb(var(--c-signal-400))",
  },
  DEPARTED: {
    label: "Departed",
    className: "border-indigo-400/30 bg-indigo-400/10 text-indigo-300",
    dot: "bg-indigo-400",
    chart: "rgb(var(--c-indigo-400))",
  },
  IN_AIR: {
    label: "In air",
    className: "border-sky-400/30 bg-sky-400/10 text-sky-300",
    dot: "bg-sky-400",
    chart: "rgb(var(--c-sky-400))",
  },
  LANDED: {
    label: "Landed",
    className: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
    dot: "bg-emerald-400",
    chart: "rgb(var(--c-jade-400))",
  },
  DELAYED: {
    label: "Delayed",
    className: "border-amber-400/30 bg-amber-400/10 text-amber-300",
    dot: "bg-amber-400",
    chart: "rgb(var(--c-ember-400))",
  },
  CANCELLED: {
    label: "Cancelled",
    className: "border-rose-400/30 bg-rose-400/10 text-rose-300",
    dot: "bg-rose-400",
    chart: "rgb(var(--c-rose-400))",
  },
};

export function statusMeta(status: string) {
  return (
    STATUS_META[status as FlightStatus] ?? {
      label: status,
      className: "border-slate-500/30 bg-slate-500/10 text-slate-300",
      dot: "bg-slate-400",
      chart: "rgb(var(--c-slate-400))",
    }
  );
}

export function parseDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatTime(value: string | Date | null | undefined): string {
  const date = parseDate(value);
  return date ? format(date, "HH:mm") : "—";
}

export function formatDate(value: string | Date | null | undefined): string {
  const date = parseDate(value);
  return date ? format(date, "dd MMM yyyy") : "—";
}

export function formatDateTime(value: string | Date | null | undefined): string {
  const date = parseDate(value);
  return date ? format(date, "dd MMM · HH:mm") : "—";
}

export function formatDateLong(value: string | Date | null | undefined): string {
  const date = parseDate(value);
  return date ? format(date, "EEEE, dd MMMM yyyy") : "—";
}

export function inputDateTime(value: string | Date | null | undefined): string {
  const date = parseDate(value);
  return date ? format(date, "yyyy-MM-dd'T'HH:mm") : "";
}

export function relativeTime(value: string | Date | null | undefined): string {
  const date = parseDate(value);
  if (!date) return "—";
  const minutes = differenceInMinutes(new Date(), date);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return format(date, "dd MMM");
}

export function dayLabel(value: string | Date | null | undefined): string {
  const date = parseDate(value);
  if (!date) return "—";
  if (isToday(date)) return "Today";
  return format(date, "dd MMM");
}

export function hoursUntil(value: string | Date | null | undefined): number | null {
  const date = parseDate(value);
  if (!date) return null;
  return Math.round((date.getTime() - Date.now()) / 3_600_000);
}

export function pct(value: number, total: number): number {
  if (!total) return 0;
  return Math.round((value / total) * 100);
}

export function inr(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function compact(value: number): string {
  return new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function classLabel(value: string): string {
  if (value === "BUSINESS") return "Business";
  if (value === "PREMIUM") return "Premium";
  return "Economy";
}

export function flightDuration(departure: string, arrival: string): string {
  const from = parseDate(departure);
  const to = parseDate(arrival);
  if (!from || !to) return "—";
  const minutes = Math.max(0, differenceInMinutes(to, from));
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

export function isoDate(value?: string | Date): string {
  const date = value ? parseDate(value) : new Date();
  return date ? format(date, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd");
}

export function parseIsoDay(value: string): Date {
  const parsed = parseISO(value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
