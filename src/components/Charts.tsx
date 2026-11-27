import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "../lib/utils";
import { useTheme, type ResolvedTheme } from "../lib/theme";

/*
 * Charts paint SVG attributes, so they cannot read the CSS theme variables the
 * rest of the UI uses. The same roles are kept here for both themes: vivid on
 * the dark scene, deeper on light glass where a pale stroke would disappear.
 */

type Palette = {
  series: string[];
  axis: string;
  legend: string;
  grid: string;
  cursor: string;
};

const PALETTE: Record<ResolvedTheme, Palette> = {
  dark: {
    series: ["#4fd8e6", "#5b8cff", "#8b7bf7", "#45c486", "#f7be4f", "#f2685c", "#7b889b"],
    axis: "#7b8b9b",
    legend: "#94a3b8",
    grid: "rgba(148,163,184,0.08)",
    cursor: "rgba(255,255,255,0.028)",
  },
  light: {
    series: ["#0d7f8f", "#3f52c9", "#4a37b8", "#12845b", "#96620b", "#b8341f", "#5f717b"],
    axis: "#4d5f69",
    legend: "#41525b",
    grid: "rgba(16,32,42,0.09)",
    cursor: "rgba(16,32,42,0.04)",
  },
};

/** Series colours the pages still pass by hand, mapped onto both palettes. */
const SERIES_KEYS = ["#4fd8e6", "#22c3d9", "#5b8cff", "#8b7bf7", "#45c486", "#34d399", "#f7be4f", "#f2685c", "#7b889b"];

export const CHART_COLORS = PALETTE.dark.series;

function useChartPalette() {
  const { resolved } = useTheme();
  const palette = PALETTE[resolved] ?? PALETTE.dark;
  const resolve = (color?: string) => {
    if (!color) return palette.series[0];
    const role = SERIES_KEYS.indexOf(color);
    return role === -1 ? color : palette.series[role % palette.series.length];
  };
  return { ...palette, resolve };
}

export function ChartCard({
  title,
  subtitle,
  children,
  action,
  className,
  height = 260,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
  height?: number;
}) {
  return (
    <section className={cn("panel flex flex-col p-4 sm:p-5", className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-[11px] text-slate-400">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      <div style={{ height }} className="w-full">
        {children}
      </div>
    </section>
  );
}

function TooltipShell({ active, payload, label }: any) {
  const { resolve } = useChartPalette();
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-white/[0.09] bg-night-900/95 px-3 py-2 text-[11px] shadow-lift backdrop-blur">
      {label ? <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.1em] text-slate-500">{label}</p> : null}
      {payload.map((entry: any) => (
        <div key={String(entry.name)} className="flex items-center gap-2 text-slate-300">
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: entry.color ?? entry.payload?.fill ?? resolve(undefined) }}
          />
          <span className="capitalize text-slate-400">{entry.name}</span>
          <span className="ml-auto font-mono tabular-nums font-medium text-white">
            {typeof entry.value === "number" ? entry.value.toLocaleString("en-IN") : entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export function FlightActivityChart({
  data,
}: {
  data: Array<{ hour: string; departures: number; arrivals: number }>;
}) {
  const { series, axis, grid, resolve } = useChartPalette();
  const axisStyle = { fontSize: 10, fill: axis, fontFamily: "IBM Plex Mono, monospace" } as const;
  const departures = resolve("#4fd8e6");
  const arrivals = resolve("#5b8cff");

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
        <defs>
          <linearGradient id="depGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={departures} stopOpacity={0.36} />
            <stop offset="100%" stopColor={departures} stopOpacity={0.015} />
          </linearGradient>
          <linearGradient id="arrGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={arrivals} stopOpacity={0.28} />
            <stop offset="100%" stopColor={arrivals} stopOpacity={0.01} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={grid} vertical={false} />
        <XAxis dataKey="hour" tick={axisStyle} tickLine={false} axisLine={false} interval={3} />
        <YAxis tick={axisStyle} tickLine={false} axisLine={false} allowDecimals={false} width={40} />
        <Tooltip content={<TooltipShell />} cursor={{ stroke: `${series[0]}38` }} />
        <Area
          type="monotone"
          dataKey="departures"
          name="Departures"
          stroke={departures}
          strokeWidth={1.6}
          fill="url(#depGradient)"
        />
        <Area
          type="monotone"
          dataKey="arrivals"
          name="Arrivals"
          stroke={arrivals}
          strokeWidth={1.3}
          fill="url(#arrGradient)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({
  data,
  height = 240,
  innerRadius = 58,
  outerRadius = 84,
}: {
  data: Array<{ name: string; value: number }>;
  height?: number;
  innerRadius?: number;
  outerRadius?: number;
}) {
  const { series } = useChartPalette();
  const total = data.reduce((sum, entry) => sum + entry.value, 0);
  return (
    <div className="relative h-full w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={innerRadius}
            outerRadius={outerRadius}
            paddingAngle={2}
            stroke="none"
          >
            {data.map((entry, index) => (
              <Cell key={entry.name} fill={series[index % series.length]} />
            ))}
          </Pie>
          <Tooltip content={<TooltipShell />} />
          <Legend
            verticalAlign="bottom"
            iconType="circle"
            iconSize={6}
            formatter={(value) => <LegendLabel>{String(value).replaceAll("_", " ")}</LegendLabel>}
          />
        </PieChart>
      </ResponsiveContainer>
      {total > 0 ? (
        <div className="pointer-events-none absolute inset-x-0 top-[38%] -translate-y-1/2 text-center">
          <p className="font-display text-lg font-semibold tabular-nums text-white">{total.toLocaleString("en-IN")}</p>
          <p className="text-[9px] uppercase tracking-[0.18em] text-slate-600">total</p>
        </div>
      ) : null}
    </div>
  );
}

function LegendLabel({ children }: { children: ReactNode }) {
  const { legend } = useChartPalette();
  return <span style={{ color: legend, fontSize: 11 }}>{children}</span>;
}

export function SimpleBarChart({
  data,
  dataKey,
  xKey,
  color,
  name,
  layout = "vertical",
  height = 240,
}: {
  data: Array<Record<string, unknown>>;
  dataKey: string;
  xKey: string;
  color?: string;
  name?: string;
  layout?: "vertical" | "horizontal";
  height?: number;
}) {
  const { axis, grid, cursor, resolve } = useChartPalette();
  const axisStyle = { fontSize: 10, fill: axis, fontFamily: "IBM Plex Mono, monospace" } as const;

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          /* Recharts inverts these names: "horizontal" draws upright bars. */
          layout={layout === "vertical" ? "horizontal" : "vertical"}
          margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid stroke={grid} horizontal={layout === "vertical"} vertical={layout === "horizontal"} />
          {layout === "vertical" ? (
            <>
              <XAxis
                dataKey={xKey}
                tick={axisStyle}
                tickLine={false}
                axisLine={false}
                interval={Math.max(0, Math.ceil(data.length / 10) - 1)}
              />
              <YAxis tick={axisStyle} tickLine={false} axisLine={false} width={44} allowDecimals={false} />
            </>
          ) : (
            <>
              <XAxis type="number" tick={axisStyle} tickLine={false} axisLine={false} allowDecimals={false} />
              <YAxis
                type="category"
                dataKey={xKey}
                tick={axisStyle}
                tickLine={false}
                axisLine={false}
                width={78}
              />
            </>
          )}
          <Tooltip content={<TooltipShell />} cursor={{ fill: cursor }} />
          <Bar
            dataKey={dataKey}
            name={name ?? dataKey}
            fill={resolve(color)}
            fillOpacity={0.85}
            radius={2}
            maxBarSize={18}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PerformanceLine({
  data,
  dataKey,
  xKey,
  name,
  color,
}: {
  data: Array<Record<string, unknown>>;
  dataKey: string;
  xKey: string;
  name: string;
  color?: string;
}) {
  const { axis, grid, resolve } = useChartPalette();
  const axisStyle = { fontSize: 10, fill: axis, fontFamily: "IBM Plex Mono, monospace" } as const;
  const stroke = resolve(color ?? "#45c486");

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid stroke={grid} vertical={false} />
        <XAxis dataKey={xKey} tick={axisStyle} tickLine={false} axisLine={false} />
        <YAxis tick={axisStyle} tickLine={false} axisLine={false} domain={[0, 100]} width={38} />
        <Tooltip content={<TooltipShell />} />
        <Line
          type="monotone"
          dataKey={dataKey}
          name={name}
          stroke={stroke}
          strokeWidth={2}
          dot={{ r: 2.5, fill: stroke, strokeWidth: 0 }}
          activeDot={{ r: 4 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
