import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import { Panel } from "./ui";

const TONES: Record<string, { text: string; bg: string; ring: string; line: string }> = {
  cyan: {
    text: "text-signal-300",
    bg: "bg-signal-500/[0.1]",
    ring: "ring-signal-500/20",
    line: "from-signal-400/80",
  },
  amber: {
    text: "text-ember-300",
    bg: "bg-ember-500/[0.1]",
    ring: "ring-ember-500/20",
    line: "from-ember-400/80",
  },
  rose: {
    text: "text-flame-300",
    bg: "bg-flame-500/[0.1]",
    ring: "ring-flame-500/20",
    line: "from-flame-400/80",
  },
  emerald: {
    text: "text-jade-300",
    bg: "bg-jade-500/[0.1]",
    ring: "ring-jade-500/20",
    line: "from-jade-400/80",
  },
  indigo: {
    text: "text-ai-300",
    bg: "bg-ai-500/[0.12]",
    ring: "ring-ai-500/20",
    line: "from-ai-400/80",
  },
  sky: {
    text: "text-sky-300",
    bg: "bg-sky-500/[0.1]",
    ring: "ring-sky-500/20",
    line: "from-sky-400/80",
  },
  slate: {
    text: "text-slate-300",
    bg: "bg-white/[0.055]",
    ring: "ring-white/10",
    line: "from-slate-400/70",
  },
};

export type StatTone = keyof typeof TONES;

export interface StatItem {
  label: string;
  value: ReactNode;
  hint?: string;
  icon: LucideIcon;
  tone?: StatTone;
  footer?: ReactNode;
}

function IconBox({
  icon: Icon,
  tone,
  size = "sm",
}: {
  icon: LucideIcon;
  tone: StatTone;
  size?: "sm" | "md";
}) {
  const colors = TONES[tone] ?? TONES.cyan;
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-md ring-1 transition duration-200 ease-smooth group-hover:-translate-y-px",
        colors.bg,
        colors.ring,
        size === "sm" ? "h-7 w-7" : "h-8 w-8",
      )}
    >
      <Icon className={cn(size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4", colors.text)} strokeWidth={1.75} />
    </span>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "cyan",
  footer,
  className,
  onClick,
}: StatItem & { className?: string; onClick?: () => void }) {
  const colors = TONES[tone] ?? TONES.cyan;
  return (
    <Panel
      className={cn(
        "group relative overflow-hidden p-4",
        onClick && "cursor-pointer transition duration-200 ease-smooth hover:-translate-y-[2px] hover:border-white/[0.13] hover:shadow-lift",
        className,
      )}
      {...(onClick ? { as: "article" as const } : {})}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-x-0 top-0 h-px bg-gradient-to-r to-transparent transition-all duration-300 ease-smooth",
          colors.line,
          onClick ? "w-10 group-hover:w-full" : "w-full opacity-60",
        )}
      />
      <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        className={cn("block w-full text-left", !onClick && "cursor-default")}
      >
        <div className="flex items-start justify-between gap-2">
          <p className="eyebrow pt-1">{label}</p>
          <IconBox icon={icon} tone={tone} />
        </div>
        <p className="mt-3 font-display text-[26px] font-semibold leading-none tabular-nums text-white">
          {value}
        </p>
        {hint ? <p className="mt-2 text-[11px] leading-snug text-slate-500">{hint}</p> : null}
        {footer ? <div className="mt-3">{footer}</div> : null}
      </button>
    </Panel>
  );
}

/**
 * The headline metric cluster: one bordered instrument panel divided by hairline
 * seams, rather than a grid of eight floating cards.
 */
export function StatRibbon({ items, className }: { items: StatItem[]; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-xl border border-white/[0.055] shadow-panel", className)}>
      <div className="grid grid-cols-2 gap-px bg-white/[0.055] md:grid-cols-4">
        {items.map((item) => {
          const colors = TONES[item.tone ?? "cyan"] ?? TONES.cyan;
          return (
            <div
              key={item.label}
              className="group relative bg-night-900 p-4 transition-colors duration-200 hover:bg-night-850"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="eyebrow pt-0.5">{item.label}</p>
                <IconBox icon={item.icon} tone={item.tone ?? "cyan"} size="sm" />
              </div>
              <p className="mt-2.5 font-display text-[27px] font-semibold leading-none tabular-nums text-white">
                {item.value}
              </p>
              <p className="mt-1.5 min-h-[14px] text-[10.5px] leading-snug text-slate-500">{item.hint}</p>
              {item.footer ? <div className="mt-2">{item.footer}</div> : null}
              <span
                aria-hidden
                className={cn(
                  "absolute inset-x-4 bottom-0 h-px bg-gradient-to-r to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-70",
                  colors.line,
                )}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
