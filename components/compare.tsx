import { clamp } from "@/lib/analytics";
import { cn } from "./ui";

export type CompareFormat = "one" | "two" | "percent" | "signed";

export interface CompareMetric {
  label: string;
  left: number;
  right: number;
  format: CompareFormat;
  higherBetter?: boolean;
  hint?: string;
}

export interface CompareAxis {
  label: string;
  left: number;
  right: number;
}

const LEFT = "#c8ff4a";
const RIGHT = "#4ad8ff";

function formatValue(value: number, format: CompareFormat): string {
  switch (format) {
    case "two":
      return value.toFixed(2);
    case "percent":
      return `${(value * 100).toFixed(1)}%`;
    case "signed":
      return `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
    default:
      return value.toFixed(1);
  }
}

function betterSide(metric: CompareMetric): "left" | "right" | null {
  if (Math.abs(metric.left - metric.right) < 0.01) return null;
  const leftBetter = metric.higherBetter === false ? metric.left < metric.right : metric.left > metric.right;
  return leftBetter ? "left" : "right";
}

export function CompareRadar({
  axes,
  leftLabel,
  rightLabel,
}: {
  axes: CompareAxis[];
  leftLabel: string;
  rightLabel: string;
}) {
  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const R = 118;
  const n = Math.max(axes.length, 3);
  const point = (i: number, radius: number) => {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius] as const;
  };
  const polygon = (side: "left" | "right") =>
    axes.map((axis, i) => point(i, (clamp(axis[side], 0, 100) / 100) * (R - 8)).join(",")).join(" ");

  return (
    <div>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="mx-auto h-auto w-full max-w-[340px]"
        role="img"
        aria-label={`Confronto radar tra ${leftLabel} e ${rightLabel}`}
      >
        <title>{`Confronto radar tra ${leftLabel} e ${rightLabel}`}</title>
        {[0.25, 0.5, 0.75, 1].map((ring) => (
          <polygon
            key={ring}
            points={axes.map((_, i) => point(i, (R - 8) * ring).join(",")).join(" ")}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
          />
        ))}
        {axes.map((axis, i) => {
          const [x, y] = point(i, R - 8);
          return <line key={axis.label} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(255,255,255,0.07)" />;
        })}
        <polygon points={polygon("left")} fill={LEFT} fillOpacity="0.14" stroke={LEFT} strokeWidth="1.8" />
        <polygon points={polygon("right")} fill={RIGHT} fillOpacity="0.12" stroke={RIGHT} strokeWidth="1.8" />
        {axes.map((axis, i) => {
          const [x, y] = point(i, R - 8);
          return <circle key={`${axis.label}-dot`} cx={x} cy={y} r="2" fill="rgba(255,255,255,0.35)" />;
        })}
        {axes.map((axis, i) => {
          const [x, y] = point(i, R + 14);
          const anchor = Math.abs(x - cx) < 12 ? "middle" : x > cx ? "start" : "end";
          return (
            <text
              key={`${axis.label}-label`}
              x={x}
              y={y}
              textAnchor={anchor}
              dominantBaseline="middle"
              fontSize="9"
              fill="rgba(255,255,255,0.52)"
            >
              {axis.label}
            </text>
          );
        })}
      </svg>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[0.65rem] text-fog">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-3 rounded-full" style={{ background: LEFT }} />
          {leftLabel}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-3 rounded-full" style={{ background: RIGHT }} />
          {rightLabel}
        </span>
      </div>
    </div>
  );
}

export function CompareBars({
  metrics,
  leftLabel,
  rightLabel,
}: {
  metrics: CompareMetric[];
  leftLabel: string;
  rightLabel: string;
}) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-[0.62rem] uppercase tracking-wider">
        <span className="flex items-center gap-1.5 font-semibold text-lime">
          <span className="h-1.5 w-3 rounded-full" style={{ background: LEFT }} />
          {leftLabel}
        </span>
        <span className="flex items-center gap-1.5 font-semibold text-cyan">
          {rightLabel}
          <span className="h-1.5 w-3 rounded-full" style={{ background: RIGHT }} />
        </span>
      </div>
      <div className="space-y-4">
        {metrics.map((metric) => {
          const low = Math.min(0, metric.left, metric.right);
          const high = Math.max(0, metric.left, metric.right);
          const span = high - low || 1;
          const zero = ((0 - low) / span) * 100;
          const left = ((metric.left - low) / span) * 100;
          const right = ((metric.right - low) / span) * 100;
          const better = betterSide(metric);
          return (
            <div key={metric.label}>
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={cn(
                    "mono text-[0.78rem] font-semibold",
                    better === "left" ? "text-lime" : "text-white/55",
                  )}
                >
                  {formatValue(metric.left, metric.format)}
                </span>
                <span className="text-center text-[0.62rem] uppercase tracking-wider text-fog">{metric.label}</span>
                <span
                  className={cn(
                    "mono text-[0.78rem] font-semibold",
                    better === "right" ? "text-cyan" : "text-white/55",
                  )}
                >
                  {formatValue(metric.right, metric.format)}
                </span>
              </div>
              <div className="mt-1.5 space-y-1">
                <div className="relative h-1.5 overflow-hidden rounded-full bg-white/8">
                  <div
                    className="absolute inset-y-0 rounded-full"
                    style={{
                      left: `${Math.min(zero, left)}%`,
                      width: `${Math.abs(left - zero)}%`,
                      background: LEFT,
                      opacity: 0.8,
                    }}
                  />
                  <div className="absolute inset-y-0 w-px bg-white/25" style={{ left: `${zero}%` }} />
                </div>
                <div className="relative h-1.5 overflow-hidden rounded-full bg-white/8">
                  <div
                    className="absolute inset-y-0 rounded-full"
                    style={{
                      left: `${Math.min(zero, right)}%`,
                      width: `${Math.abs(right - zero)}%`,
                      background: RIGHT,
                      opacity: 0.8,
                    }}
                  />
                  <div className="absolute inset-y-0 w-px bg-white/25" style={{ left: `${zero}%` }} />
                </div>
              </div>
              {metric.hint && <div className="mt-1 text-[0.56rem] text-white/25">{metric.hint}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function countWins(metrics: CompareMetric[]): { left: number; right: number; ties: number } {
  return metrics.reduce(
    (out, metric) => {
      const better = betterSide(metric);
      if (better === "left") out.left += 1;
      else if (better === "right") out.right += 1;
      else out.ties += 1;
      return out;
    },
    { left: 0, right: 0, ties: 0 },
  );
}
