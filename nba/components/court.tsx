import type { Shot, ZoneStat } from "@/nba/lib/analytics";
import { COURT_TOP, HOOP, ZONE_LABEL } from "@/nba/lib/analytics";
import { cn } from "./ui";

const W = 500;
const H = 470;
const SCALE = 10;
const BASE = -4.5;

const sx = (x: number) => x * SCALE;
const sy = (y: number) => (COURT_TOP - y) * SCALE;

function heatColor(v: number): string {
  // violet -> lime -> orange
  const stops: [number, number[]][] = [
    [0, [74, 59, 255]],
    [0.55, [200, 255, 74]],
    [1, [255, 95, 77]],
  ];
  let a = stops[0];
  let b = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (v >= stops[i][0] && v <= stops[i + 1][0]) {
      a = stops[i];
      b = stops[i + 1];
      break;
    }
  }
  const t = (v - a[0]) / Math.max(0.0001, b[0] - a[0]);
  const rgb = a[1].map((c, i) => Math.round(c + (b[1][i] - c) * t));
  return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
}

export function ShotCourt({
  heat,
  shots,
  showDots = false,
  className,
}: {
  heat: number[][];
  shots?: Shot[];
  showDots?: boolean;
  className?: string;
}) {
  const rows = heat.length;
  const cols = heat[0]?.length ?? 1;
  const cw = W / cols;
  const ch = H / rows;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={cn("h-auto w-full", className)}
      role="img"
      aria-label="Mappa dei tiri"
    >
      <defs>
        <clipPath id="courtClip">
          <rect x="0" y="0" width={W} height={H} rx="6" />
        </clipPath>
        <radialGradient id="courtGlow" cx="50%" cy="88%" r="70%">
          <stop offset="0%" stopColor="#141a24" stopOpacity="1" />
          <stop offset="100%" stopColor="#080a0f" stopOpacity="1" />
        </radialGradient>
      </defs>

      <g clipPath="url(#courtClip)">
        <rect x="0" y="0" width={W} height={H} fill="url(#courtGlow)" />

        {heat.map((row, r) =>
          row.map((v, c) => {
            if (v < 0.04) return null;
            const opacity = Math.pow(v, 0.62) * 0.9;
            return (
              <rect
                key={`${r}-${c}`}
                x={c * cw}
                y={r * ch}
                width={cw + 0.6}
                height={ch + 0.6}
                fill={heatColor(Math.min(1, v))}
                opacity={opacity}
                rx={1.5}
              />
            );
          }),
        )}

        {/* court markings */}
        <g fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.6">
          <rect x="1" y="1" width={W - 2} height={H - 2} rx="4" />
          {/* paint */}
          <rect x={sx(17)} y={sy(14.5)} width={sx(16)} height={(14.5 - BASE) * SCALE} />
          {/* free throw circle */}
          <circle cx={sx(25)} cy={sy(14.5)} r={6 * SCALE} />
          {/* restricted area */}
          <path d={`M ${sx(25) - 40} ${sy(HOOP.y)} A 40 40 0 0 1 ${sx(25) + 40} ${sy(HOOP.y)}`} />
          {/* three point line */}
          <path
            d={`M ${sx(3)} ${sy(0)} L ${sx(3)} ${sy(8.95)} A ${23.75 * SCALE} ${23.75 * SCALE} 0 0 1 ${sx(47)} ${sy(8.95)} L ${sx(47)} ${sy(0)}`}
          />
          {/* backboard + rim */}
          <line x1={sx(22)} y1={sy(-1)} x2={sx(28)} y2={sy(-1)} strokeWidth="2.4" />
          <circle cx={sx(HOOP.x)} cy={sy(HOOP.y)} r={7} stroke="#ffbe4d" strokeWidth="2.2" />
        </g>

        {showDots &&
          (shots ?? []).map((s, i) => (
            <circle
              key={i}
              cx={sx(s.x)}
              cy={sy(s.y)}
              r={s.made ? 3.1 : 2.4}
              fill={s.made ? "#e9edf5" : "transparent"}
              stroke={s.made ? "rgba(0,0,0,0.45)" : "rgba(255,255,255,0.5)"}
              strokeWidth={s.made ? 0.8 : 1.1}
            />
          ))}
      </g>
    </svg>
  );
}

export function HeatLegend({ shots, made }: { shots: number; made: number }) {
  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[0.62rem] text-fog">
      <div className="flex items-center gap-2">
        <span>Freddo</span>
        <div className="flex overflow-hidden rounded-full">
          {[0.15, 0.35, 0.55, 0.75, 0.95].map((v) => (
            <span key={v} className="h-2 w-4" style={{ background: heatColor(v) }} />
          ))}
        </div>
        <span>Caldo</span>
      </div>
      <span className="mono">
        {shots} tiri · {made} canestri
      </span>
    </div>
  );
}

export function ZoneTable({ zones, accent = "lime" }: { zones: ZoneStat[]; accent?: "lime" | "cyan" }) {
  const top = [...zones].sort((a, b) => b.attempts - a.attempts).slice(0, 5);
  return (
    <div className="mt-3 space-y-1.5">
      {top.map((z) => (
        <div key={z.zone} className="flex items-center gap-2.5 text-[0.7rem]">
          <span className="w-24 shrink-0 text-fog">{ZONE_LABEL[z.zone]}</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/8">
            <div
              className={accent === "lime" ? "h-full bg-lime/70" : "h-full bg-cyan/70"}
              style={{ width: `${Math.min(100, z.share * 100)}%` }}
            />
          </div>
          <span className="mono w-10 shrink-0 text-right text-white/80">{(z.share * 100).toFixed(0)}%</span>
          <span className="mono w-16 shrink-0 text-right text-fog">
            {z.makes}/{z.attempts} · {(z.efg * 100).toFixed(0)}
          </span>
        </div>
      ))}
    </div>
  );
}
