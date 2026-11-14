/** Converte una quota americana in decimale (formato europeo). Es. +150 → 2.50, -110 → 1.91. */
export const decimalOdds = (american?: number): number | null => {
  if (typeof american !== "number" || !Number.isFinite(american) || american === 0) return null;
  return american > 0 ? 1 + american / 100 : 1 + 100 / Math.abs(american);
};

export const fmtOdds = (american?: number): string => {
  const decimal = decimalOdds(american);
  return decimal === null ? "—" : decimal.toFixed(2);
};

export const fmtPct = (n: number, digits = 1): string => `${(n * 100).toFixed(digits)}%`;

export const fmtNum = (n: number, digits = 1): string =>
  Number.isFinite(n) ? n.toFixed(digits).replace(/\.0$/, "") : "—";

export const fmtSigned = (n: number, digits = 1): string =>
  `${n > 0 ? "+" : ""}${n.toFixed(digits).replace(/\.0$/, "")}`;

export const fmtSalary = (n?: number): string => {
  if (!n || !Number.isFinite(n)) return "—";
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1000)}K`;
  return `$${n}`;
};

export const fmtDate = (iso?: string): string => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "—";
  return d.toLocaleDateString("it-IT", { weekday: "short", day: "2-digit", month: "short" });
};

export const fmtTime = (iso?: string): string => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "—";
  return d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
};

export const fmtDateTime = (iso?: string): string => `${fmtDate(iso)} · ${fmtTime(iso)}`;

export const restDays = (lastIso?: string, now = new Date()): number | null => {
  if (!lastIso) return null;
  const last = new Date(lastIso);
  if (Number.isNaN(+last)) return null;
  return Math.max(0, Math.round((+now - +last) / 86_400_000));
};

export const ordinal = (n: number): string => `${n}°`;

export const shortName = (name: string): string => {
  const parts = name.split(" ");
  return parts.length > 2 ? parts.slice(0, -1).join(" ") : name;
};
