import type { ReactNode } from "react";

export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

export function Card({
  children,
  className = "",
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return <div className={cn("card", padded && "p-5", className)}>{children}</div>;
}

export function SectionTitle({
  kicker,
  title,
  hint,
  right,
}: {
  kicker?: string;
  title: string;
  hint?: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        {kicker && <div className="label mb-1">{kicker}</div>}
        <h2 className="text-lg font-semibold tracking-tight text-white">{title}</h2>
        {hint && <p className="mt-1 max-w-2xl text-xs leading-relaxed text-fog">{hint}</p>}
      </div>
      {right}
    </div>
  );
}

type Tone = "neutral" | "lime" | "rose" | "amber" | "cyan" | "violet" | "mint";

const TONES: Record<Tone, string> = {
  neutral: "border-white/10 bg-white/5 text-white/70",
  lime: "border-lime/30 bg-lime/10 text-lime",
  rose: "border-rose/30 bg-rose/10 text-rose",
  amber: "border-amber/30 bg-amber/10 text-amber",
  cyan: "border-cyan/30 bg-cyan/10 text-cyan",
  violet: "border-violet/30 bg-violet/10 text-violet",
  mint: "border-mint/30 bg-mint/10 text-mint",
};

export function Chip({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return <span className={cn("chip", TONES[tone], className)}>{children}</span>;
}

export function Stat({
  label,
  value,
  sub,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  tone?: Tone;
}) {
  const color =
    tone === "lime" ? "text-lime" : tone === "rose" ? "text-rose" : tone === "cyan" ? "text-cyan" : "text-white";
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2.5">
      <div className="label text-[0.6rem]">{label}</div>
      <div className={cn("mono mt-1 text-lg font-semibold leading-none", color)}>{value}</div>
      {sub && <div className="mt-1 text-[0.65rem] text-fog">{sub}</div>}
    </div>
  );
}

export function Meter({ value, tone = "lime" }: { value: number; tone?: Tone }) {
  const bar = tone === "rose" ? "bg-rose" : tone === "amber" ? "bg-amber" : tone === "cyan" ? "bg-cyan" : "bg-lime";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/8">
      <div className={cn("h-full rounded-full", bar)} style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
    </div>
  );
}

export function ProbabilityBar({
  left,
  right,
  leftLabel,
  rightLabel,
}: {
  left: number;
  right: number;
  leftLabel: string;
  rightLabel: string;
}) {
  const l = Math.max(0.05, Math.min(0.95, left));
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-[0.7rem] text-fog">
        <span className="mono font-semibold text-lime">{(l * 100).toFixed(0)}%</span>
        <span className="mono font-semibold text-cyan">{((1 - l) * 100).toFixed(0)}%</span>
      </div>
      <div className="flex h-2 overflow-hidden rounded-full bg-white/8">
        <div className="bg-lime/80" style={{ width: `${l * 100}%` }} />
        <div className="bg-cyan/70" style={{ width: `${(1 - l) * 100}%` }} />
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[0.65rem] text-fog">
        <span className="truncate pr-2">{leftLabel}</span>
        <span className="truncate pl-2 text-right">{rightLabel}</span>
      </div>
    </div>
  );
}

export function DualRow({
  label,
  left,
  right,
  leftShare,
  hint,
}: {
  label: string;
  left: string;
  right: string;
  leftShare: number;
  hint?: string;
}) {
  const share = Math.max(0.08, Math.min(0.92, leftShare));
  return (
    <div className="py-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="mono text-sm font-semibold text-white">{left}</span>
        <span className="text-[0.66rem] uppercase tracking-wider text-fog">{label}</span>
        <span className="mono text-sm font-semibold text-white">{right}</span>
      </div>
      <div className="mt-2 flex h-1 overflow-hidden rounded-full bg-white/8">
        <div className="bg-lime/70" style={{ width: `${share * 100}%` }} />
        <div className="bg-cyan/50" style={{ width: `${(1 - share) * 100}%` }} />
      </div>
      {hint && <div className="mt-1.5 text-[0.65rem] leading-relaxed text-fog">{hint}</div>}
    </div>
  );
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.01] px-4 py-8 text-center">
      <div className="text-sm font-semibold text-white/70">{title}</div>
      {hint && <div className="mt-1 text-xs text-fog">{hint}</div>}
    </div>
  );
}

export function TeamLogo({ src, alt, size = 32 }: { src?: string; alt: string; size?: number }) {
  if (!src) {
    return (
      <div
        className="flex items-center justify-center rounded-full bg-white/8 text-[0.6rem] font-bold text-white/70"
        style={{ width: size, height: size }}
      >
        {alt.slice(0, 3)}
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} width={size} height={size} className="object-contain" loading="lazy" />;
}

export function Divider() {
  return <div className="hairline my-5" />;
}

export function Callout({ children, tone = "amber" }: { children: ReactNode; tone?: Tone }) {
  return (
    <div className={cn("rounded-xl border px-3.5 py-3 text-[0.72rem] leading-relaxed", TONES[tone])}>{children}</div>
  );
}
