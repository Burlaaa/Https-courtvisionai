import type { Json } from "./euroleague";

export type HighlightKind = "clutch" | "andone" | "dunk" | "block" | "steal" | "three" | "score";

export interface Highlight {
  id: string;
  period: number;
  clock: string;
  secondsLeft: number;
  text: string;
  kind: HighlightKind;
  points: number;
  athleteId?: string;
  teamId: string;
  teamAbbr: string;
  score: string;
  margin: number;
  priority: number;
}

const KIND_PRIORITY: Record<HighlightKind, number> = {
  clutch: 0,
  andone: 1,
  dunk: 2,
  block: 3,
  steal: 4,
  three: 5,
  score: 6,
};

function parseClock(clock?: string): number {
  if (!clock) return 0;
  const [m, s] = clock.split(":").map((n) => Number(n));
  if (!Number.isFinite(m)) return 0;
  return m * 60 + (Number.isFinite(s) ? s : 0);
}

function kindOf(play: Json, points: number, period: number, margin: number, secondsLeft: number): HighlightKind {
  const text = String(play?.text ?? "");
  const type = String(play?.type?.text ?? "");
  if (period >= 4 && secondsLeft <= 300 && margin <= 5) return "clutch";
  if (/\(foul:?\s*[^)]*\)/i.test(text) && play?.scoringPlay) return "andone";
  if (/dunk/i.test(type) || /dunk/i.test(text)) return "dunk";
  if (points === 3) return "three";
  if (/block/i.test(type)) return "block";
  if (/steal/i.test(text)) return "steal";
  return "score";
}

/**
 * Turns a play-by-play into a short feed of the plays that actually mattered.
 * Scoring plays, blocks and steals only; clutch plays first, then dunks, then threes.
 */
export function buildHighlights(
  summary: Json,
  opts: { teamId?: string; athleteId?: string; limit?: number } = {},
): Highlight[] {
  const plays: Json[] = summary?.plays ?? [];
  if (!plays.length) return [];
  const comp = summary?.header?.competitions?.[0];
  const competitors: Json[] = comp?.competitors ?? [];
  const abbrById = new Map<string, string>();
  let homeAbbr = "HOME";
  let awayAbbr = "AWAY";
  for (const c of competitors) {
    const id = String(c?.team?.id ?? "");
    abbrById.set(id, c?.team?.abbreviation ?? "");
    if (c?.homeAway === "home") homeAbbr = c?.team?.abbreviation ?? "HOME";
    if (c?.homeAway === "away") awayAbbr = c?.team?.abbreviation ?? "AWAY";
  }

  const out: Highlight[] = [];
  const seen = new Set<string>();

  for (const p of plays) {
    const teamId = String(p?.team?.id ?? "");
    if (opts.teamId && teamId !== opts.teamId) continue;
    const athleteId = p?.participants?.[0]?.athlete?.id ? String(p.participants[0].athlete.id) : undefined;
    if (opts.athleteId && athleteId !== opts.athleteId) continue;

    const type = String(p?.type?.text ?? "");
    const text = String(p?.text ?? "").trim();
    if (!text) continue;

    const isScore = Boolean(p?.scoringPlay);
    const isDefense = /block|steal/i.test(type) || /\(.*steals?\)|blocks .*shot/i.test(text);
    if (!isScore && !isDefense) continue;
    if (seen.has(text)) continue;

    const period = Number(p?.period?.number ?? 0);
    const clock = String(p?.clock?.displayValue ?? "");
    const secondsLeft = parseClock(clock);
    const homeScore = Number(p?.homeScore ?? 0);
    const awayScore = Number(p?.awayScore ?? 0);
    const margin = Math.abs(homeScore - awayScore);
    const points = Number(p?.scoreValue ?? 0);
    const kind = kindOf(p, points, period, margin, secondsLeft);

    seen.add(text);
    out.push({
      id: String(p?.id ?? `${period}-${clock}-${text.slice(0, 12)}`),
      period,
      clock,
      secondsLeft,
      text,
      kind,
      points,
      athleteId,
      teamId,
      teamAbbr: abbrById.get(teamId) ?? "",
      score: `${awayAbbr} ${awayScore}–${homeScore} ${homeAbbr}`,
      margin,
      priority: KIND_PRIORITY[kind],
    });
  }

  return out
    .sort((a, b) => a.priority - b.priority || b.period - a.period || a.secondsLeft - b.secondsLeft)
    .slice(0, opts.limit ?? 12);
}

export const HIGHLIGHT_LABEL: Record<HighlightKind, string> = {
  clutch: "Clutch",
  andone: "And-one",
  dunk: "Dunk",
  block: "Stoppata",
  steal: "Rubata",
  three: "Da 3",
  score: "Canestro",
};
