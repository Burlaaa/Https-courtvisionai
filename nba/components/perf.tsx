import { clamp } from "@/nba/lib/analytics";
import { cn } from "./ui";

const tone = (v: number) =>
  v >= 75 ? "#3b82f6" : v >= 58 ? "#4ad8ff" : v >= 42 ? "#ffbe4d" : "#ff5f7e";

export function PerfGauge({
  value,
  size = 108,
  caption = "PI",
  sub,
}: {
  value: number | null;
  size?: number;
  caption?: string;
  sub?: string;
}) {
  const v = value ?? 0;
  const r = size / 2 - 9;
  const c = 2 * Math.PI * r;
  const pct = clamp(v, 0, 100) / 100;
  const color = tone(v);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.08)" strokeWidth="8" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth="8"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c * pct} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="mono text-xl font-bold leading-none" style={{ color }}>
          {value === null ? "—" : Math.round(v)}
        </span>
        <span className="mt-1 text-[0.5rem] uppercase tracking-[0.16em] text-fog">{caption}</span>
        {sub && <span className="mt-0.5 text-[0.5rem] text-white/30">{sub}</span>}
      </div>
    </div>
  );
}

export function Radar({
  axes,
  size = 236,
  color = "#3b82f6",
}: {
  axes: { label: string; value: number }[];
  size?: number;
  color?: string;
}) {
  const cx = size / 2;
  const cy = size / 2;
  const R = size / 2 - 30;
  const n = Math.max(axes.length, 3);
  const point = (i: number, radius: number) => {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius] as const;
  };
  const polygon = axes
    .map((a, i) => point(i, (clamp(a.value, 0, 100) / 100) * (R - 10)).join(","))
    .join(" ");

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="h-auto w-full max-w-[300px]">
      {[0.25, 0.5, 0.75, 1].map((ring) => (
        <polygon
          key={ring}
          points={axes.map((_, i) => point(i, (R - 10) * ring).join(",")).join(" ")}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
        />
      ))}
      {axes.map((a, i) => {
        const [x, y] = point(i, R - 10);
        return <line key={a.label} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(255,255,255,0.07)" />;
      })}
      <polygon points={polygon} fill={color} fillOpacity="0.16" stroke={color} strokeWidth="1.8" />
      {axes.map((a, i) => {
        const [x, y] = point(i, R - 10);
        return <circle key={`${a.label}-d`} cx={x} cy={y} r="2" fill={color} opacity="0.55" />;
      })}
      {axes.map((a, i) => {
        const [x, y] = point(i, R + 8);
        const anchor = Math.abs(x - cx) < 12 ? "middle" : x > cx ? "start" : "end";
        return (
          <text
            key={`${a.label}-t`}
            x={x}
            y={y}
            textAnchor={anchor}
            dominantBaseline="middle"
            fontSize="8.5"
            fill="rgba(255,255,255,0.45)"
          >
            {a.label}
          </text>
        );
      })}
    </svg>
  );
}

export function PiBreakdown({
  items,
  compact = false,
}: {
  items: { label: string; pct: number; value: string; rank?: number; of?: number; weight?: number }[];
  compact?: boolean;
}) {
  return (
    <div className={cn("space-y-2.5", compact && "space-y-2")}>
      {items.map((item) => (
        <div key={item.label}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[0.68rem] text-white/60">
              {item.label}
              {item.weight ? <span className="ml-1 text-white/25">{(item.weight * 100).toFixed(0)}%</span> : null}
            </span>
            <span className="mono text-[0.68rem] font-semibold text-white">
              {item.value}
              {item.rank && item.of ? <span className="ml-1.5 text-[0.55rem] text-fog">#{item.rank}</span> : null}
            </span>
          </div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/8">
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.max(2, item.pct * 100)}%`, background: tone(item.pct * 100) }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RankPill({ rank, of }: { rank: number; of: number }) {
  const top = rank <= 5;
  const bottom = rank > of - 6;
  return (
    <span
      className={cn(
        "chip",
        top ? "border-lime/30 bg-lime/10 text-lime" : bottom ? "border-rose/25 bg-rose/10 text-rose" : "text-white/50",
      )}
    >
      #{rank} / {of}
    </span>
  );
}
