export type BuilderLegKind = "book" | "prop";

export interface BuilderLeg {
  id: string;
  gameId: string;
  gameLabel: string;
  label: string;
  kind: BuilderLegKind;
  detail: string;
  probability: number;
  fairOdds: number;
  minOdds: number;
  bookOdds?: number;
  rationale: string;
}

export const BUILDER_MAX_LEGS = 4;
export const BUILDER_EDGE_TARGET = 0.03;

export type BuilderFeasibility = "Alta" | "Media" | "Bassa";
export type BuilderTone = "lime" | "cyan" | "amber" | "rose";

export interface BuilderResult {
  probability: number;
  fairOdds: number;
  minOdds: number;
  bookOdds: number | null;
  implied: number | null;
  ev: number | null;
  edge: number | null;
  feasibility: BuilderFeasibility;
  tone: BuilderTone;
}

/**
 * A parlay is only independent when it does not contain two bets on the same
 * game. The UI enforces one selection per game and combines the probabilities
 * multiplicatively, without inventing a correlation adjustment.
 */
export function combinedBookOdds(legs: BuilderLeg[]): number | null {
  if (!legs.length) return null;
  let odds = 1;
  for (const leg of legs) {
    if (typeof leg.bookOdds !== "number" || !Number.isFinite(leg.bookOdds) || leg.bookOdds <= 1) {
      return null;
    }
    odds *= leg.bookOdds;
  }
  return odds;
}

export function combineBuilderLegs(legs: BuilderLeg[], bookOdds?: number | null): BuilderResult {
  const probability = Math.min(
    0.995,
    Math.max(
      0.0001,
      legs.reduce((product, leg) => product * Math.max(0.0001, Math.min(0.999, leg.probability)), 1),
    ),
  );
  const fairOdds = 1 / probability;
  const minOdds = (1 + BUILDER_EDGE_TARGET) / probability;
  const validBook =
    typeof bookOdds === "number" && Number.isFinite(bookOdds) && bookOdds > 1 ? bookOdds : null;
  const implied = validBook ? 1 / validBook : null;
  const ev = validBook ? probability * validBook - 1 : null;
  const edge = implied === null ? null : probability - implied;

  const feasibility: BuilderFeasibility =
    probability >= 0.5 ? "Alta" : probability >= 0.3 ? "Media" : "Bassa";
  const tone: BuilderTone =
    feasibility === "Alta" ? "lime" : feasibility === "Media" ? "cyan" : probability >= 0.15 ? "amber" : "rose";

  return { probability, fairOdds, minOdds, bookOdds: validBook, implied, ev, edge, feasibility, tone };
}
