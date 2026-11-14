import Link from "next/link";
import { cn } from "./ui";

/** Vertical bars for a short per-game series. Server-rendered, no chart library. */
export function BarSeries({
  items,
  height = 96,
  color = "#ff7a18",
  format = (v: number) => v.toFixed(0),
}: {
  items: { label: string; value: number; hint?: string }[];
  height?: number;
  color?: string;
  format?: (v: number) => string;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <div className="mt-2">
      <div className="flex items-end gap-1.5" style={{ height }}>
        {items.map((item, i) => (
          <div key={`${item.label}-${i}`} className="group relative flex h-full flex-1 flex-col justify-end">
            <div
              className="w-full rounded-t-[3px] transition group-hover:opacity-90"
              style={{
                height: `${Math.max(3, (item.value / max) * 100)}%`,
                background: `linear-gradient(180deg, ${color}, ${color}55)`,
              }}
              title={`${item.label}: ${format(item.value)}${item.hint ? ` · ${item.hint}` : ""}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5">
        {items.map((item, i) => (
          <div key={`${item.label}-${i}`} className="flex-1 truncate text-center text-[0.5rem] text-white/30">
            {item.label}
          </div>
        ))}
      </div>
      <div className="mono mt-1 flex justify-between text-[0.52rem] text-white/25">
        <span>max {format(max)}</span>
        <span>{items.length} gare</span>
      </div>
    </div>
  );
}

/** Line/area chart for a trend (impact, PIR, minutes). */
export function TrendLine({
  items,
  height = 110,
  color = "#ff7a18",
  id = "trend",
}: {
  items: { label: string; value: number }[];
  height?: number;
  color?: string;
  id?: string;
}) {
  if (!items.length) return null;
  const w = 320;
  const h = 100;
  const pad = 8;
  const values = items.map((i) => i.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = items.length > 1 ? (w - pad * 2) / (items.length - 1) : 0;
  const points = items.map((item, i) => {
    const x = pad + i * step;
    const y = h - pad - ((item.value - min) / span) * (h - pad * 2);
    return { x, y, ...item };
  });
  const line = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const area = `${pad},${h - pad} ${line} ${pad + (items.length - 1) * step},${h - pad}`;

  return (
    <div className="mt-2" style={{ height }}>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-full w-full">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={area} fill={`url(#${id})`} />
        <polyline points={line} fill="none" stroke={color} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
        {points.map((p, i) => (
          <circle key={`${p.label}-${i}`} cx={p.x} cy={p.y} r="1.8" fill={color} />
        ))}
      </svg>
      <div className="mono flex justify-between text-[0.52rem] text-white/25">
        <span>min {min.toFixed(1)}</span>
        <span>max {max.toFixed(1)}</span>
      </div>
    </div>
  );
}

/** Horizontal percentage bar for shooting splits. */
export function SplitBar({
  label,
  value,
  max = 100,
  color = "#ff7a18",
  note,
}: {
  label: string;
  value: number;
  max?: number;
  color?: string;
  note?: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[0.66rem] text-white/55">{label}</span>
        <span className="mono text-[0.68rem] font-semibold text-white">{value.toFixed(1)}%</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/8">
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.min(100, Math.max(2, (value / max) * 100))}%`, background: color }}
        />
      </div>
      {note && <div className="mt-0.5 text-[0.5rem] text-white/25">{note}</div>}
    </div>
  );
}

/** Two-series bar comparison: one row per metric, one bar per subject. */
export function CompareBars({
  items,
  nameA,
  nameB,
  colorA = "#ff7a18",
  colorB = "#d9d2c7",
}: {
  items: { label: string; a: number; b: number; max?: number; format?: (v: number) => string }[];
  nameA: string;
  nameB: string;
  colorA?: string;
  colorB?: string;
}) {
  return (
    <div className="mt-2">
      <div className="mb-2 flex flex-wrap items-center gap-3 text-[0.58rem] text-white/45">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: colorA }} />
          {nameA}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: colorB }} />
          {nameB}
        </span>
      </div>
      <div className="space-y-2.5">
        {items.map((item) => {
          const max = item.max ?? Math.max(Math.abs(item.a), Math.abs(item.b), 1);
          const format = item.format ?? ((v: number) => v.toFixed(1));
          return (
            <div key={item.label}>
              <div className="flex items-baseline justify-between gap-2 text-[0.62rem]">
                <span className="text-white/50">{item.label}</span>
                <span className="mono text-white/70">
                  <span style={{ color: colorA }}>{format(item.a)}</span>
                  <span className="mx-1 text-white/20">/</span>
                  <span style={{ color: colorB }}>{format(item.b)}</span>
                </span>
              </div>
              <div className="mt-1 space-y-0.5">
                <div className="h-1 overflow-hidden rounded-full bg-white/6">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(2, (Math.abs(item.a) / max) * 100)}%`, background: colorA }}
                  />
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-white/6">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(2, (Math.abs(item.b) / max) * 100)}%`, background: colorB }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Two overlapping trend lines on a shared scale. */
export function CompareTrend({
  labels,
  a,
  b,
  nameA,
  nameB,
  colorA = "#ff7a18",
  colorB = "#d9d2c7",
}: {
  labels: string[];
  a: number[];
  b: number[];
  nameA: string;
  nameB: string;
  colorA?: string;
  colorB?: string;
}) {
  const n = Math.max(a.length, b.length);
  if (!n) return null;
  const values = [...a, ...b];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const w = 320;
  const h = 100;
  const pad = 8;
  const step = n > 1 ? (w - pad * 2) / (n - 1) : 0;
  const path = (series: number[]) =>
    series
      .map((v, i) => `${(pad + i * step).toFixed(1)},${(h - pad - ((v - min) / span) * (h - pad * 2)).toFixed(1)}`)
      .join(" ");

  return (
    <div className="mt-2">
      <div className="mb-1 flex flex-wrap items-center gap-3 text-[0.58rem] text-white/45">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: colorA }} />
          {nameA}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: colorB }} />
          {nameB}
        </span>
      </div>
      <div className="h-[110px]">
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-full w-full">
          {[0.25, 0.5, 0.75].map((g) => (
            <line key={g} x1={pad} y1={pad + (h - pad * 2) * g} x2={w - pad} y2={pad + (h - pad * 2) * g} stroke="rgba(255,255,255,0.06)" />
          ))}
          <polyline points={path(a)} fill="none" stroke={colorA} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
          <polyline points={path(b)} fill="none" stroke={colorB} strokeWidth="1.8" vectorEffect="non-scaling-stroke" strokeDasharray="4 3" />
        </svg>
      </div>
      <div className="mono flex justify-between text-[0.5rem] text-white/25">
        <span>{labels[0]}</span>
        <span>{labels[n - 1]}</span>
      </div>
    </div>
  );
}

/** Compact ranked list with proportional bars, used for league leaderboards. */
export function RankList({
  items,
  unit,
  color = "#ff7a18",
}: {
  items: { label: string; sub?: string; value: number; href?: string }[];
  unit: string;
  color?: string;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <div className="mt-2 space-y-1.5">
      {items.map((item) => {
        const row = (
          <div className="group">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-[0.68rem] text-white/75 group-hover:text-white">
                {item.label}
                {item.sub ? <span className="ml-1 text-[0.5rem] text-white/25">{item.sub}</span> : null}
              </span>
              <span className="mono shrink-0 text-[0.65rem] font-semibold text-white">
                {item.value.toFixed(1)} <span className="text-[0.5rem] font-normal text-white/30">{unit}</span>
              </span>
            </div>
            <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-white/6">
              <div className="h-full rounded-full" style={{ width: `${(item.value / max) * 100}%`, background: color }} />
            </div>
          </div>
        );
        return item.href ? (
          <Link key={item.label} href={item.href} className={cn("block")}>
            {row}
          </Link>
        ) : (
          <div key={item.label}>{row}</div>
        );
      })}
    </div>
  );
}
