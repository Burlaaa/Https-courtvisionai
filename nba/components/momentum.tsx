import type { NightMomentumPoint } from "@/nba/lib/night";

const W = 760;
const H = 230;
const PAD_X = 30;
const PLOT_TOP = 24;
const PLOT_BOTTOM = H - 30;
const MID = (PLOT_TOP + PLOT_BOTTOM) / 2;
const HALF = (PLOT_BOTTOM - PLOT_TOP) / 2;

export function MomentumChart({
  points,
  totalSeconds,
  homeAbbr,
  awayAbbr,
  windowSeconds = 180,
}: {
  points: NightMomentumPoint[];
  totalSeconds: number;
  homeAbbr: string;
  awayAbbr: string;
  windowSeconds?: number;
}) {
  if (points.length < 2) return null;

  const step = Math.max(1, Math.ceil(points.length / 110));
  const sampled = points.filter((_, i) => i % step === 0 || i === points.length - 1);
  const maxAbs = Math.max(6, ...sampled.map((p) => Math.abs(p.value)));

  const x = (t: number) => PAD_X + (Math.min(t, totalSeconds) / totalSeconds) * (W - PAD_X * 2);
  const y = (m: number) => MID - (m / maxAbs) * HALF;

  const line = sampled.map((p) => `${x(p.t).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = `M ${x(0).toFixed(1)} ${MID} L ${sampled
    .map((p) => `${x(p.t).toFixed(1)} ${y(p.value).toFixed(1)}`)
    .join(" L ")} L ${x(sampled[sampled.length - 1].t).toFixed(1)} ${MID} Z`;
  const last = sampled[sampled.length - 1];
  const minutes = Math.round(windowSeconds / 60);

  // One label per quarter, centered under the quarter it describes.
  const segments: { start: number; end: number; label: string }[] = [];
  for (let i = 0; i < 4; i += 1) {
    segments.push({ start: i * 720, end: (i + 1) * 720, label: `Q${i + 1}` });
  }
  for (let t = 2880, ot = 1; t < totalSeconds; t += 300, ot += 1) {
    segments.push({ start: t, end: Math.min(t + 300, totalSeconds), label: `OT${ot}` });
  }
  const visibleSegments = segments.filter((s) => s.start < totalSeconds);

  return (
    <div className="w-full">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[0.58rem] uppercase tracking-wider">
        <span className="flex items-center gap-1.5 text-lime">
          <span className="h-1.5 w-4 rounded-full bg-lime/80" />
          {homeAbbr} · spinge
        </span>
        <span className="text-fog">media mobile · ultimi {minutes} minuti</span>
        <span className="flex items-center gap-1.5 text-cyan">
          {awayAbbr} · spinge
          <span className="h-1.5 w-4 rounded-full bg-cyan/80" />
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Momentum: ${homeAbbr} sopra la linea quando segna più di ${awayAbbr} negli ultimi ${minutes} minuti`}
      >
        <defs>
          <clipPath id="momentum-above">
            <rect x="0" y="0" width={W} height={MID} />
          </clipPath>
          <clipPath id="momentum-below">
            <rect x="0" y={MID} width={W} height={H - MID} />
          </clipPath>
        </defs>

        {[1, 0.5, -0.5, -1].map((v) => (
          <line
            key={v}
            x1={PAD_X}
            x2={W - PAD_X}
            y1={y(maxAbs * v)}
            y2={y(maxAbs * v)}
            stroke="currentColor"
            className="text-white/[0.06]"
            strokeDasharray="3 5"
          />
        ))}
        <line x1={PAD_X} x2={W - PAD_X} y1={MID} y2={MID} stroke="currentColor" className="text-white/20" />

        <text x={2} y={PLOT_TOP + 8} fontSize="8" fill="currentColor" className="text-white/30">
          +{maxAbs}
        </text>
        <text x={2} y={MID + 3} fontSize="8" fill="currentColor" className="text-white/30">
          0
        </text>
        <text x={2} y={PLOT_BOTTOM} fontSize="8" fill="currentColor" className="text-white/30">
          -{maxAbs}
        </text>

        {visibleSegments.map((segment, index) =>
          index > 0 ? (
            <line
              key={`divider-${segment.label}`}
              x1={x(segment.start)}
              x2={x(segment.start)}
              y1={PLOT_TOP}
              y2={PLOT_BOTTOM}
              stroke="currentColor"
              className="text-white/[0.07]"
            />
          ) : null,
        )}

        <path d={area} fill="currentColor" className="text-lime" opacity="0.13" clipPath="url(#momentum-above)" />
        <path d={area} fill="currentColor" className="text-cyan" opacity="0.13" clipPath="url(#momentum-below)" />

        <polyline
          points={line}
          fill="none"
          stroke="currentColor"
          className="text-lime"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          clipPath="url(#momentum-above)"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={line}
          fill="none"
          stroke="currentColor"
          className="text-cyan"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          clipPath="url(#momentum-below)"
          vectorEffect="non-scaling-stroke"
        />

        <circle
          cx={x(last.t)}
          cy={y(last.value)}
          r="3.2"
          fill="currentColor"
          className={last.value >= 0 ? "text-lime" : "text-cyan"}
        />

        {visibleSegments.map((segment) => (
          <text
            key={`label-${segment.label}`}
            x={x((segment.start + segment.end) / 2)}
            y={H - 6}
            textAnchor="middle"
            fontSize="9"
            fill="currentColor"
            className="text-white/30"
          >
            {segment.label}
          </text>
        ))}
      </svg>

      <div className="mt-1 flex items-center justify-between text-[0.58rem] text-white/30">
        <span>palla a due</span>
        <span className="mono">
          vantaggio finale {last.margin > 0 ? "+" : ""}
          {last.margin}
        </span>
      </div>
    </div>
  );
}
