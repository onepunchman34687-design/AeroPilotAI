import { useId, useMemo } from "react";
import { cn, statusMeta } from "../lib/utils";

export interface HorizonAirport {
  code: string;
  city: string;
  total: number;
  departures: number;
  arrivals: number;
}

export interface HorizonFlight {
  id: string;
  flightNumber: string;
  departure: { code: string };
  arrival: { code: string };
  status: string;
}

const VIEW_W = 720;
const VIEW_H = 286;
const PAD_X = 62;
const HORIZON_Y = 204;

type Point = { x: number; y: number };

function stationX(index: number, count: number): number {
  if (count <= 1) return VIEW_W / 2;
  return PAD_X + (index / (count - 1)) * (VIEW_W - PAD_X * 2);
}

function arcPath(a: Point, b: Point): string {
  const dx = Math.abs(a.x - b.x);
  const lift = 84 + dx * 0.34;
  const midX = (a.x + b.x) / 2;
  return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${midX.toFixed(1)} ${(HORIZON_Y - lift).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

/**
 * The network horizon: every station on one line, live sectors arcing above it.
 * Driven entirely by today's flight records — nothing here is decorative fiction.
 */
export function NetworkHorizon({
  airports,
  flights,
  compact = false,
  className,
}: {
  airports: HorizonAirport[];
  flights: HorizonFlight[];
  compact?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");

  const nodes = useMemo(() => {
    const list = airports.slice(0, 8);
    const map = new Map<string, Point>();
    list.forEach((airport, index) => {
      map.set(airport.code, { x: stationX(index, list.length), y: HORIZON_Y });
    });
    return { list, map };
  }, [airports]);

  const sectors = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ key: string; path: string; color: string; active: boolean }> = [];
    for (const flight of flights) {
      const from = nodes.map.get(flight.departure.code);
      const to = nodes.map.get(flight.arrival.code);
      if (!from || !to) continue;
      const key = `${flight.departure.code}-${flight.arrival.code}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        key,
        path: arcPath(from, to),
        color: statusMeta(flight.status).chart,
        active: flight.status === "IN_AIR" || flight.status === "DEPARTED",
      });
      if (out.length >= 14) break;
    }
    // Draw quiet sectors first so live ones sit on top.
    return out.sort((a, b) => Number(a.active) - Number(b.active));
  }, [flights, nodes.map]);

  const liveSectors = sectors.filter((sector) => sector.active).length;
  const maxTotal = nodes.list.reduce((max, item) => Math.max(max, item.total), 1);

  return (
    <div className={cn("relative w-full", className)}>
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Network horizon: ${nodes.list.length} stations, ${sectors.length} sectors drawn, ${liveSectors} airborne`}
      >
        <defs>
          <linearGradient id={`${uid}-glow`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#22c3d9" stopOpacity="0.16" />
            <stop offset="70%" stopColor="#22c3d9" stopOpacity="0.03" />
            <stop offset="100%" stopColor="#22c3d9" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${uid}-line`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#4fd8e6" stopOpacity="0" />
            <stop offset="18%" stopColor="#4fd8e6" stopOpacity="0.42" />
            <stop offset="50%" stopColor="#4fd8e6" stopOpacity="0.6" />
            <stop offset="82%" stopColor="#4fd8e6" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#4fd8e6" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${uid}-scan`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#4fd8e6" stopOpacity="0" />
            <stop offset="50%" stopColor="#4fd8e6" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#4fd8e6" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`${uid}-halo`}>
            <stop offset="0%" stopColor="#4fd8e6" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#4fd8e6" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* airglow rising from the horizon */}
        <rect x="0" y="0" width={VIEW_W} height={HORIZON_Y} fill={`url(#${uid}-glow)`} />

        {/* measurement ticks under the line */}
        {Array.from({ length: 37 }).map((_, index) => {
          const x = PAD_X + (index * (VIEW_W - PAD_X * 2)) / 36;
          const tall = index % 3 === 0;
          return (
            <line
              key={`tick-${index}`}
              x1={x}
              y1={HORIZON_Y}
              x2={x}
              y2={HORIZON_Y + (tall ? 5 : 2)}
              stroke="rgba(148,163,184,0.2)"
              strokeWidth="1"
            />
          );
        })}

        {/* the horizon itself */}
        <line
          x1={PAD_X - 22}
          y1={HORIZON_Y}
          x2={VIEW_W - PAD_X + 22}
          y2={HORIZON_Y}
          stroke={`url(#${uid}-line)`}
          strokeWidth="1"
        />
        <line
          x1={PAD_X - 22}
          y1={HORIZON_Y}
          x2={VIEW_W - PAD_X + 22}
          y2={HORIZON_Y}
          stroke="#4fd8e6"
          strokeOpacity="0.14"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* halo behind the busiest station */}
        {nodes.list.map((airport, index) =>
          airport.total === maxTotal ? (
            <circle
              key={`halo-${airport.code}`}
              cx={stationX(index, nodes.list.length)}
              cy={HORIZON_Y}
              r={52}
              fill={`url(#${uid}-halo)`}
            />
          ) : null,
        )}

        {/* sector arcs */}
        <g fill="none" strokeLinecap="round">
          {sectors.map((sector) => (
            <path
              key={`base-${sector.key}`}
              d={sector.path}
              stroke={sector.color}
              strokeWidth={sector.active ? 1.25 : 1}
              opacity={sector.active ? 0.4 : 0.16}
            />
          ))}
          {sectors
            .filter((sector) => sector.active)
            .map((sector) => (
              <path
                key={`flow-${sector.key}`}
                d={sector.path}
                stroke={sector.color}
                strokeWidth="1.4"
                opacity="0.85"
                className="horizon-flow motion-reduce:animate-none"
              />
            ))}
        </g>

        {/* scan sweep */}
        <g className="horizon-scan motion-reduce:hidden">
          <rect x="-14" y="10" width="30" height={HORIZON_Y - 10} fill={`url(#${uid}-scan)`} />
        </g>

        {/* stations */}
        {nodes.list.map((airport, index) => {
          const x = stationX(index, nodes.list.length);
          const isBusiest = airport.total === maxTotal;
          return (
            <g key={airport.code} className="horizon-node" style={{ animationDelay: `${index * 55}ms` }}>
              {isBusiest ? (
                <circle cx={x} cy={HORIZON_Y} r={7} fill="none" stroke="rgba(79,216,230,0.4)" strokeWidth="1">
                  <animate attributeName="r" values="5;11;5" dur="4.5s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.65;0;0.65" dur="4.5s" repeatCount="indefinite" />
                </circle>
              ) : null}
              <circle cx={x} cy={HORIZON_Y} r={3.4} fill="#05070c" stroke="rgba(79,216,230,0.3)" strokeWidth="1" />
              <circle cx={x} cy={HORIZON_Y} r={isBusiest ? 2 : 1.5} fill={isBusiest ? "#4fd8e6" : "#8fa3b8"} />

              {!compact ? (
                <>
                  <text
                    x={x}
                    y={HORIZON_Y + 22}
                    textAnchor="middle"
                    fill="#e2e9f2"
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                    letterSpacing="0.1em"
                  >
                    {airport.code}
                  </text>
                  <text
                    x={x}
                    y={HORIZON_Y + 38}
                    textAnchor="middle"
                    fill="#6b7a91"
                    fontSize="9"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {airport.total}
                  </text>
                </>
              ) : null}
            </g>
          );
        })}
      </svg>

      {!compact ? (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-baseline justify-between px-1">
          <p className="eyebrow">Network horizon</p>
          <p className="font-mono text-[10px] tabular-nums text-slate-500">
            {sectors.length} sectors · <span className="text-signal-300">{liveSectors} airborne</span>
          </p>
        </div>
      ) : null}
    </div>
  );
}
