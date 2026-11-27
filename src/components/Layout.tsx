import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  CalendarClock,
  Check,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Plane,
  PlaneTakeoff,
  Radar,
  ScanLine,
  Settings,
  Sparkles,
  Ticket,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useApi } from "../hooks/useApi";
import { api } from "../lib/api";
import type { NotificationItem } from "../lib/types";
import { moveIndicator, splitChars } from "../lib/motion";
import { cn, formatTime, initials, relativeTime } from "../lib/utils";
import { Badge, IconButton, RoleBadge, Spinner, Toaster } from "./ui";
import { ChatWidget } from "./ChatWidget";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  {
    group: "Operations",
    items: [
      { to: "/overview", label: "Overview", icon: LayoutDashboard },
      { to: "/operations", label: "Flight Operations", icon: Radar },
      { to: "/schedule", label: "Flight Schedule", icon: CalendarClock },
    ],
  },
  {
    group: "Commercial",
    items: [
      { to: "/passengers", label: "Passenger Management", icon: Users },
      { to: "/reservations", label: "Reservations", icon: Ticket },
      { to: "/check-in", label: "Check-in & Boarding", icon: ScanLine },
    ],
  },
  {
    group: "Network",
    items: [
      { to: "/fleet", label: "Aircraft Fleet", icon: Plane },
      { to: "/airports", label: "Airport & Gates", icon: Building2 },
      { to: "/alerts", label: "Delays & Alerts", icon: AlertTriangle },
    ],
  },
  {
    group: "Intelligence",
    items: [
      { to: "/analytics", label: "Analytics", icon: BarChart3 },
      { to: "/assistant", label: "AI Assistant", icon: Sparkles },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

const ROUTE_META: Record<string, { title: string; eyebrow: string }> = {
  "/overview": { title: "Network overview", eyebrow: "Operations control" },
  "/operations": { title: "Flight operations", eyebrow: "Live board" },
  "/schedule": { title: "Flight schedule", eyebrow: "Planning" },
  "/passengers": { title: "Passenger management", eyebrow: "Manifests" },
  "/reservations": { title: "Reservations", eyebrow: "Commercial" },
  "/check-in": { title: "Check-in & boarding", eyebrow: "Ground operations" },
  "/fleet": { title: "Aircraft fleet", eyebrow: "Fleet" },
  "/airports": { title: "Airport & gates", eyebrow: "Network" },
  "/alerts": { title: "Delays & alerts", eyebrow: "Disruption" },
  "/analytics": { title: "Analytics", eyebrow: "Performance" },
  "/assistant": { title: "AeroPilot AI", eyebrow: "Intelligence" },
  "/settings": { title: "Settings", eyebrow: "Workspace" },
};

const SEVERITY_TONE: Record<string, string> = {
  INFO: "bg-sky-400",
  WARNING: "bg-ember-400",
  CRITICAL: "bg-flame-400",
};

/** Heading that rises one character at a time, whole string kept for screen readers. */
function SplitHeading({ text }: { text: string }) {
  let index = 0;
  return (
    <h1 key={text} className="split-heading font-display text-[17px] font-semibold leading-none tracking-tight">
      <span aria-hidden="true">
        {splitChars(text).map(({ word, wordIndex }) => (
          <span key={`${word}-${wordIndex}`}>
            {wordIndex > 0 ? " " : null}
            <span className="split-word">
              {[...word].map((char, charIndex) => (
                <span
                  key={`${char}-${charIndex}`}
                  className="ch"
                  style={{ "--i": index++ } as React.CSSProperties}
                >
                  {char}
                </span>
              ))}
            </span>
          </span>
        ))}
      </span>
      <span className="sr-only">{text}</span>
    </h1>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [bellOpen, setBellOpen] = useState(false);
  const [clock, setClock] = useState(new Date());
  const meta = ROUTE_META[location.pathname] ?? { title: "Network overview", eyebrow: "Operations" };

  const railRef = useRef<HTMLDivElement | null>(null);
  const railIndicator = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const dockIndicator = useRef<HTMLDivElement | null>(null);
  const placed = useRef(false);

  const notifications = useApi<{ notifications: NotificationItem[]; unread: number }>(
    "/notifications?limit=20",
  );
  const unread = notifications.data?.unread ?? 0;

  useEffect(() => {
    setBellOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => notifications.refetch(), 90_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Place the indicators. First paint is instant; route changes animate. */
  const place = (animate: boolean) => {
    const railTrack = railRef.current;
    const dockTrack = dockRef.current;
    const railTarget = railTrack?.querySelector<HTMLElement>('[data-active="true"]') ?? null;
    const dockTarget = dockTrack?.querySelector<HTMLElement>('[data-active="true"]') ?? null;

    moveIndicator(railIndicator.current, railTarget, { animate, radius: 13 });
    moveIndicator(dockIndicator.current, dockTarget, { animate, radius: 12 });

    if (animate) dockTarget?.scrollIntoView({ inline: "center", block: "nearest" });
  };

  useLayoutEffect(() => {
    place(placed.current);
    placed.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    const remeasure = () => place(false);
    window.addEventListener("resize", remeasure);
    document.fonts?.ready.then(remeasure).catch(() => {});
    const observer = new ResizeObserver(remeasure);
    if (railRef.current) observer.observe(railRef.current);
    if (dockRef.current) observer.observe(dockRef.current);
    return () => {
      window.removeEventListener("resize", remeasure);
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const istTime = useMemo(
    () =>
      new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      }).format(clock),
    [clock],
  );

  async function markAllRead() {
    await api("/notifications/read-all", { method: "POST" });
    notifications.refetch();
  }

  async function markRead(id: string) {
    await api(`/notifications/${id}/read`, { method: "PATCH" });
    notifications.refetch();
  }

  const isActive = (to: string) => location.pathname === to;

  return (
    <div className="h-full overflow-hidden">
      <div className="scene" aria-hidden="true" />

      <div className="stage">
        {/* ------------------------------------------------------------ rail */}
        <aside className="rail glass desktop-only" aria-label="Primary navigation">
          <div
            className="flex h-[60px] shrink-0 items-center justify-center"
            style={{ boxShadow: "inset 0 -1px 0 var(--line)" }}
          >
            <Link
              to="/overview"
              aria-label="AeroPilot AI — network overview"
              className="relative flex h-9 w-9 items-center justify-center rounded-[12px]"
              style={{ background: "var(--accent-soft)", boxShadow: "inset 0 0 0 1px var(--line)" }}
            >
              <PlaneTakeoff className="h-4 w-4" strokeWidth={1.9} style={{ color: "var(--accent-text)" }} />
              <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-signal-400" />
            </Link>
          </div>

          <div className="rail-nav" ref={railRef}>
            <div className="indicator" ref={railIndicator} aria-hidden="true" />
            <nav className="flex flex-col items-center gap-1 py-2">
              {NAV.map((section, sectionIndex) => (
                <div key={section.group} className="flex flex-col items-center gap-1">
                  {sectionIndex > 0 ? (
                    <span
                      className="my-1 h-px w-6"
                      style={{ background: "var(--line)" }}
                      aria-hidden="true"
                    />
                  ) : null}
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.to);
                    const showCount = item.to === "/alerts" && unread > 0;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        data-active={active}
                        aria-current={active ? "page" : undefined}
                        title={item.label}
                        aria-label={item.label}
                        className="rail-link"
                      >
                        <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.1 : 1.7} />
                        {showCount ? (
                          <span
                            className="absolute right-1 top-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full px-1 text-[9px] font-bold tabular-nums"
                            style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
                          >
                            {unread > 9 ? "9+" : unread}
                          </span>
                        ) : null}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>

          <div
            className="flex shrink-0 flex-col items-center gap-1 p-2"
            style={{ boxShadow: "inset 0 1px 0 var(--line)" }}
          >
            <ThemeToggle />
            <Link
              to="/settings"
              aria-label="Account settings"
              className="flex h-8 w-8 items-center justify-center rounded-full font-mono text-[11px] font-semibold"
              style={{
                background: "var(--accent-soft)",
                boxShadow: "inset 0 0 0 1px var(--line)",
                color: "var(--accent-text)",
              }}
            >
              {user ? initials(user.name) : "AP"}
            </Link>
            <IconButton label="Sign out" onClick={logout} className="h-8 w-8">
              <LogOut className="h-3.5 w-3.5" />
            </IconButton>
          </div>
        </aside>

        {/* ---------------------------------------------------------- window */}
        <div className="window glass">
          <header className="window-bar flex h-16 shrink-0 items-center gap-3 px-4 sm:px-5">
            <div className="mobile-only items-center gap-2.5">
              <Link
                to="/overview"
                aria-label="AeroPilot AI — network overview"
                className="flex h-8 w-8 items-center justify-center rounded-[10px]"
                style={{ background: "var(--accent-soft)", boxShadow: "inset 0 0 0 1px var(--line)" }}
              >
                <PlaneTakeoff className="h-4 w-4" strokeWidth={1.9} style={{ color: "var(--accent-text)" }} />
              </Link>
            </div>

            <div className="min-w-0 flex-1">
              <p
                className="text-[9px] font-semibold uppercase leading-none tracking-[0.22em]"
                style={{ color: "var(--accent-text)" }}
              >
                {meta.eyebrow}
              </p>
              <div className="mt-1.5 min-w-0">
                <SplitHeading text={meta.title} />
              </div>
            </div>

            <div className="desktop-only items-center gap-2">
              <Badge tone="emerald" className="gap-1.5">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-70 animate-pulse-ring" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                </span>
                Live simulation
              </Badge>
              <div
                className="rounded-full px-2.5 py-1.5 font-mono text-[11px] tabular-nums"
                style={{ background: "rgb(var(--c-ink) / 0.045)", color: "rgb(var(--c-slate-300))" }}
              >
                {istTime}
                <span className="ml-1" style={{ color: "rgb(var(--c-slate-600))" }}>
                  IST
                </span>
              </div>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((value) => !value)}
                aria-label="Notifications"
                aria-expanded={bellOpen}
                className="icon-btn relative"
              >
                <Bell className="h-4 w-4" />
                {unread > 0 ? (
                  <span
                    className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold"
                    style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
                  >
                    {unread > 9 ? "9+" : unread}
                  </span>
                ) : null}
              </button>

              {bellOpen ? (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setBellOpen(false)} aria-hidden="true" />
                  <div className="glass absolute right-0 z-50 mt-2 w-[320px] overflow-hidden rounded-[20px] sm:w-[380px]">
                    <div
                      className="flex items-center justify-between px-4 py-3"
                      style={{ boxShadow: "inset 0 -1px 0 var(--line)" }}
                    >
                      <div>
                        <p className="text-xs font-semibold" style={{ color: "rgb(var(--c-ink))" }}>
                          Operations alerts
                        </p>
                        <p className="text-[10px]" style={{ color: "rgb(var(--c-slate-500))" }}>
                          {unread} unread
                        </p>
                      </div>
                      {unread > 0 ? (
                        <button
                          onClick={markAllRead}
                          className="flex items-center gap-1 text-[10.5px] font-medium"
                          style={{ color: "var(--accent-text)" }}
                        >
                          <Check className="h-3 w-3" /> Mark all read
                        </button>
                      ) : null}
                    </div>
                    <div className="max-h-[360px] overflow-y-auto">
                      {notifications.loading && !notifications.data ? (
                        <div className="flex items-center justify-center py-8">
                          <Spinner />
                        </div>
                      ) : notifications.data?.notifications.length ? (
                        notifications.data.notifications.slice(0, 8).map((item) => (
                          <button
                            key={item.id}
                            onClick={() => markRead(item.id)}
                            className="flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors"
                            style={{
                              boxShadow: "inset 0 -1px 0 var(--line)",
                              background: !item.read ? "var(--accent-soft)" : undefined,
                            }}
                          >
                            <span
                              className={cn(
                                "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                                SEVERITY_TONE[item.severity] ?? "bg-slate-400",
                              )}
                            />
                            <span className="min-w-0 flex-1">
                              <span
                                className="block truncate text-[12px] font-medium"
                                style={{ color: "rgb(var(--c-slate-100))" }}
                              >
                                {item.title}
                              </span>
                              <span className="mt-0.5 block line-clamp-2 text-[11px] leading-snug text-slate-400">
                                {item.message}
                              </span>
                              <span className="mt-1 block text-[10px] text-slate-600">
                                {relativeTime(item.createdAt)}
                              </span>
                            </span>
                          </button>
                        ))
                      ) : (
                        <p className="px-4 py-8 text-center text-[11px] text-slate-500">
                          No operational alerts right now.
                        </p>
                      )}
                    </div>
                    <Link
                      to="/alerts"
                      className="flex items-center justify-between px-4 py-2.5 text-[11px] font-medium"
                      style={{ color: "var(--accent-text)" }}
                    >
                      Open alert centre
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </>
              ) : null}
            </div>

            <ThemeToggle className="mobile-only" />

            <Link
              to="/settings"
              aria-label="Account settings"
              className="desktop-only h-9 w-9 items-center justify-center rounded-full font-mono text-[11px] font-semibold"
              style={{
                background: "var(--accent-soft)",
                boxShadow: "inset 0 0 0 1px var(--line)",
                color: "var(--accent-text)",
              }}
            >
              {user ? initials(user.name) : "AP"}
            </Link>
          </header>

          <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
            <div key={location.pathname} className="page-enter mx-auto w-full max-w-[1360px]">
              {children}
            </div>
          </main>

          <footer
            className="shrink-0 px-4 py-2.5 sm:px-6"
            style={{ boxShadow: "inset 0 1px 0 var(--line)" }}
          >
            <div className="mx-auto flex max-w-[1360px] flex-col gap-0.5 text-[10px] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
              <p>AeroPilot AI · simulated airline operations · all flights and timings are fictional</p>
              <p className="desktop-only items-center gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3 w-3 text-emerald-500/70" /> audit logging active
                </span>
                <span className="text-slate-700">•</span>
                <span className="font-mono">{formatTime(new Date())} local</span>
                {user ? (
                  <>
                    <span className="text-slate-700">•</span>
                    <RoleBadge role={user.role} />
                  </>
                ) : null}
              </p>
            </div>
          </footer>
        </div>
      </div>

      {/* ------------------------------------------------------------- dock */}
      <div className="dock glass" aria-label="Primary navigation">
        <div className="dock__track" ref={dockRef}>
          <div className="indicator" ref={dockIndicator} aria-hidden="true" />
          {NAV.flatMap((section) => section.items).map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                data-active={active}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                className="dock__link"
              >
                <Icon className="h-[17px] w-[17px]" strokeWidth={active ? 2.1 : 1.7} />
                <span className="w-full truncate text-center text-[8.5px] font-medium leading-none">
                  {item.label.split(" ")[0]}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {location.pathname !== "/assistant" ? <ChatWidget /> : null}
      <Toaster />
    </div>
  );
}
