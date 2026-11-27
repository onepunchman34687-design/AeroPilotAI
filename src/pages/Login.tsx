import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  PlaneTakeoff,
  ShieldCheck,
  Sparkles,
  Waypoints,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { formatApiError } from "../lib/api";
import { Button, Field, InlineAlert, TextInput } from "../components/ui";
import { ThemeToggle } from "../components/ThemeToggle";

/*
 * Development builds only: Vite inlines `import.meta.env.DEV` as false for a
 * production build, so the seeded demo passwords never reach the bundle.
 */
const DEMO_ACCOUNTS = import.meta.env.DEV
  ? [
      {
        label: "Administrator",
        email: "admin@aeropilot.ai",
        password: "Admin@123",
        description: "Full flight, aircraft and schedule control",
      },
      {
        label: "Operations staff",
        email: "ops@aeropilot.ai",
        password: "Ops@123",
        description: "Boarding, gates and check-in",
      },
    ]
  : [];

const CAPABILITIES = [
  {
    icon: Waypoints,
    title: "One surface for the operating day",
    body: "Schedule, gates, aircraft and manifests share a single board.",
  },
  {
    icon: Sparkles,
    title: "An AI coordinator with an approval gate",
    body: "It reads the same records you do — and never writes without confirmation.",
  },
];

/** A decorative runway perspective. No data, no invented numbers. */
function RunwayMark() {
  const leftLights = Array.from({ length: 12 }).map((_, index) => {
    const t = index / 11;
    return {
      x: 292 - 252 * t,
      y: 40 + 160 * t,
      r: 1 + t * 1.5,
      opacity: 0.18 + t * 0.4,
    };
  });
  const rightLights = leftLights.map((light) => ({ ...light, x: 600 - light.x }));

  return (
    <svg
      viewBox="0 0 600 210"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] w-full opacity-90"
      aria-hidden
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="runway-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22c3d9" stopOpacity="0" />
          <stop offset="100%" stopColor="#22c3d9" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id="runway-centre" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f7be4f" stopOpacity="0.05" />
          <stop offset="100%" stopColor="#f7be4f" stopOpacity="0.4" />
        </linearGradient>
      </defs>

      {/* runway edges */}
      <path d="M292 40 L40 210 L560 210 L308 40 Z" fill="url(#runway-fade)" opacity="0.12" />
      <path d="M292 40 L40 210" stroke="rgba(148,163,184,0.18)" strokeWidth="1" fill="none" />
      <path d="M308 40 L560 210" stroke="rgba(148,163,184,0.18)" strokeWidth="1" fill="none" />

      {/* centreline */}
      <path
        d="M300 44 L300 210"
        stroke="url(#runway-centre)"
        strokeWidth="2"
        strokeDasharray="5 14"
      />

      {/* edge lighting */}
      {leftLights.map((light, index) => (
        <circle key={`l-${index}`} cx={light.x} cy={light.y} r={light.r} fill="#f7be4f" opacity={light.opacity} />
      ))}
      {rightLights.map((light, index) => (
        <circle key={`r-${index}`} cx={light.x} cy={light.y} r={light.r} fill="#f7be4f" opacity={light.opacity} />
      ))}
    </svg>
  );
}

export default function Login() {
  const { login, user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && user) {
    const target = (location.state as { from?: string })?.from ?? "/overview";
    return <Navigate to={target} replace />;
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
      navigate("/overview", { replace: true });
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  function useDemo(account: (typeof DEMO_ACCOUNTS)[number]) {
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  }

  return (
    <div className="relative flex h-[100dvh] flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      <div className="scene" aria-hidden="true" />
      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>
      {/* ------------------------------------------------------- brand panel */}
      <div className="relative hidden flex-1 overflow-hidden border-r border-white/[0.055] lg:flex">
        <div className="absolute inset-0 grid-lines opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-b from-signal-500/[0.055] via-transparent to-transparent" />
        <RunwayMark />

        <div className="relative z-10 flex w-full flex-col justify-between p-10 pb-16 xl:p-14 xl:pb-20">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-md border border-signal-500/25 bg-signal-500/[0.09]">
              <PlaneTakeoff className="h-5 w-5 text-signal-300" strokeWidth={1.9} />
              <span className="absolute -right-px -top-px h-1.5 w-1.5 rounded-full bg-signal-400 shadow-glow" />
            </div>
            <div>
              <p className="font-display text-[14px] font-semibold leading-none tracking-tight text-white">
                AeroPilot <span className="text-signal-300">AI</span>
              </p>
              <p className="mt-1.5 text-[9px] uppercase leading-none tracking-[0.24em] text-slate-600">
                Network operations control
              </p>
            </div>
          </div>

          <div className="max-w-xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.028] px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              <span className="h-1 w-1 rounded-full bg-signal-400" />
              Simulated airline operations
            </p>

            <h1 className="mt-5 font-display text-[40px] font-semibold leading-[1.05] tracking-[-0.025em] text-white xl:text-[48px]">
              Run the network.
              <br />
              <span className="bg-gradient-to-r from-signal-300 to-ai-300 bg-clip-text text-transparent">
                Ask what happened.
              </span>
            </h1>

            <p className="mt-5 max-w-md text-[13.5px] leading-relaxed text-slate-400">
              A single operations surface for schedules, passengers, gates and fleet — with an AI coordinator that
              queries the same database and prepares changes for your approval.
            </p>

            <div className="mt-9 space-y-3">
              {CAPABILITIES.map((item) => (
                <div key={item.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-signal-500/[0.09] ring-1 ring-signal-500/15">
                    <item.icon className="h-3.5 w-3.5 text-signal-300" strokeWidth={1.8} />
                  </span>
                  <div>
                    <p className="text-[12.5px] font-medium text-slate-200">{item.title}</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500">{item.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex max-w-md items-start gap-2.5 rounded-lg border border-white/[0.055] bg-white/[0.015] p-3.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
            <p className="text-[10.5px] leading-relaxed text-slate-500">
              Every flight, passenger, contact detail and timing in this system is fictional and does not represent
              real-time aviation data.
            </p>
          </div>
        </div>
      </div>

      {/* -------------------------------------------------------------- form */}
      <div className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-10 lg:overflow-y-auto">
        <div className="glass w-full max-w-[420px] rounded-[28px] p-6 sm:p-8">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-md border border-signal-500/25 bg-signal-500/[0.09]">
              <PlaneTakeoff className="h-5 w-5 text-signal-300" strokeWidth={1.9} />
            </div>
            <div>
              <p className="font-display text-[14px] font-semibold leading-none text-white">AeroPilot AI</p>
              <p className="mt-1.5 text-[9px] uppercase leading-none tracking-[0.24em] text-slate-600">
                Flight operations
              </p>
            </div>
          </div>

          <p className="eyebrow">Crew access</p>
          <h2 className="mt-2 font-display text-[26px] font-semibold leading-tight text-white">
            Sign in to operations
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-400">
            {DEMO_ACCOUNTS.length > 0
              ? "Use a demo account below, or your issued operations credentials."
              : "Use your issued operations credentials to sign in."}
          </p>

          <form onSubmit={onSubmit} className="mt-7 space-y-4">
            <Field label="Work email">
              <div className="relative">
                <Mail className="input-icon" />
                <TextInput
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@aeropilot.ai"
                  autoComplete="username"
                  required
                  className="pl-9"
                />
              </div>
            </Field>

            <Field label="Password">
              <div className="relative">
                <Lock className="input-icon" />
                <TextInput
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                  className="pl-9 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-slate-500 transition hover:bg-white/[0.05] hover:text-slate-300"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>

            {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}

            <Button type="submit" variant="primary" loading={submitting} className="w-full py-2.5">
              {submitting ? "Authenticating…" : "Enter operations centre"}
              {!submitting ? <ArrowRight className="h-3.5 w-3.5 opacity-60" /> : null}
            </Button>
          </form>

          {DEMO_ACCOUNTS.length > 0 ? (
          <div className="mt-8">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-px flex-1 bg-white/[0.06]" />
              <span className="text-[9px] uppercase tracking-[0.22em] text-slate-600">Demo access</span>
              <span className="h-px flex-1 bg-white/[0.06]" />
            </div>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => useDemo(account)}
                  className="group flex w-full items-center justify-between gap-3 rounded-lg border border-white/[0.055] bg-white/[0.015] px-3.5 py-3 text-left transition duration-200 ease-smooth hover:-translate-y-px hover:border-signal-500/25 hover:bg-signal-500/[0.035]"
                >
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-slate-100">{account.label}</p>
                    <p className="truncate text-[10.5px] text-slate-500">
                      {account.email} · {account.description}
                    </p>
                  </div>
                  <span className="shrink-0 rounded border border-white/[0.09] bg-white/[0.035] px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-slate-500 transition group-hover:border-signal-500/25 group-hover:text-signal-300">
                    Use
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-4 text-center text-[10.5px] leading-relaxed text-slate-600">
              Demo passwords are seeded for local use only. Rotate them in Settings before any shared deployment.
            </p>
          </div>
          ) : null}
        </div>
      </div>

      {submitting ? (
        <div className="pointer-events-none fixed bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/[0.09] bg-night-900/95 px-4 py-2 text-[11px] text-slate-300 shadow-lift">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-signal-300" /> Opening operations centre
        </div>
      ) : null}
    </div>
  );
}
