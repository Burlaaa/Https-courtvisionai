export const SIMULATION_ITERATIONS = 10_000;
const TEAM_SIGMA = 8.2;
const PACE_SIGMA = 0.035;

export interface GameSimulation {
  gameId: string;
  iterations: number;
  homeWinProb: number;
  awayWinProb: number;
  meanHomePts: number;
  meanAwayPts: number;
  meanMargin: number;
  medianMargin: number;
  p5Margin: number;
  p95Margin: number;
  meanTotal: number;
  medianTotal: number;
  p5Total: number;
  p95Total: number;
  homeCover: (homeSpread: number) => number;
  awayCover: (homeSpread: number) => number;
  over: (line: number) => number;
  under: (line: number) => number;
  /** P(lo < home margin <= hi), used for winning-margin bands. */
  marginBetween: (lo: number, hi: number) => number;
}

export interface SimulationInput {
  gameId: string;
  homePts: number;
  awayPts: number;
  pace: number;
  iterations?: number;
}

function hashSeed(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(rng: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / Math.max(values.length, 1);

function quantile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[index];
}

function upperBound(sorted: number[], value: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid] <= value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Simulates team scoring with a shared pace shock plus independent team
 * execution noise. That preserves the natural correlation between the two
 * scores and lets us derive exact cover/total probabilities for any line.
 */
export function buildSimulation(input: SimulationInput): GameSimulation {
  const iterations = Math.max(1_000, Math.floor(input.iterations ?? SIMULATION_ITERATIONS));
  const rng = mulberry32(hashSeed(`${input.gameId}:${input.homePts}:${input.awayPts}:${input.pace}`));
  const margins: number[] = new Array(iterations);
  const totals: number[] = new Array(iterations);
  let homeWins = 0;
  let homePoints = 0;
  let awayPoints = 0;

  for (let i = 0; i < iterations; i++) {
    const paceShock = 1 + normal(rng) * PACE_SIGMA;
    const home = Math.max(60, input.homePts * paceShock + normal(rng) * TEAM_SIGMA);
    const away = Math.max(60, input.awayPts * paceShock + normal(rng) * TEAM_SIGMA);
    const margin = home - away;
    const total = home + away;
    margins[i] = margin;
    totals[i] = total;
    homePoints += home;
    awayPoints += away;
    if (margin > 0) homeWins += 1;
  }

  margins.sort((a, b) => a - b);
  totals.sort((a, b) => a - b);

  const homeCover = (homeSpread: number) => {
    const threshold = -homeSpread;
    return (iterations - upperBound(margins, threshold)) / iterations;
  };
  const awayCover = (homeSpread: number) => {
    const threshold = -homeSpread;
    return upperBound(margins, threshold) / iterations;
  };
  const over = (line: number) => (iterations - upperBound(totals, line)) / iterations;
  const under = (line: number) => upperBound(totals, line) / iterations;
  const marginBetween = (lo: number, hi: number) =>
    Math.max(0, upperBound(margins, hi) - upperBound(margins, lo)) / iterations;

  return {
    gameId: input.gameId,
    iterations,
    homeWinProb: homeWins / iterations,
    awayWinProb: 1 - homeWins / iterations,
    meanHomePts: homePoints / iterations,
    meanAwayPts: awayPoints / iterations,
    meanMargin: mean(margins),
    medianMargin: quantile(margins, 0.5),
    p5Margin: quantile(margins, 0.05),
    p95Margin: quantile(margins, 0.95),
    meanTotal: mean(totals),
    medianTotal: quantile(totals, 0.5),
    p5Total: quantile(totals, 0.05),
    p95Total: quantile(totals, 0.95),
    homeCover,
    awayCover,
    over,
    under,
    marginBetween,
  };
}
