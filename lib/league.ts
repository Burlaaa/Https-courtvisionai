import { getStandings, getTeamStats, getTeams, type TeamRef } from "./euroleague";
import { buildMetrics, leagueFromStandings, type LeagueAverages, type TeamMetrics } from "./analytics";

export interface RankScore {
  value: number;
  pct: number; // 0..1 percentile
  rank: number;
  of: number;
}

export interface TeamRankings {
  netRtg: RankScore;
  offRtg: RankScore;
  defRtg: RankScore;
  efg: RankScore;
  tovPct: RankScore;
  orb: RankScore;
  astTo: RankScore;
  ftRate: RankScore;
  threeRate: RankScore;
  ts: RankScore;
  astPct: RankScore;
  threePct: RankScore;
  ptsPerShot: RankScore;
  steals: RankScore;
  blocks: RankScore;
  fouls: RankScore;
  pressure: RankScore;
  pace: RankScore;
}

export interface Luck {
  expectedWins: number;
  delta: number;
  pythPct: number;
}

export interface LeagueTable {
  teams: TeamMetrics[];
  byId: Record<string, TeamMetrics>;
  refs: Record<string, TeamRef>;
  league: LeagueAverages;
  rankings: Record<string, TeamRankings>;
  pi: Record<string, number>;
  luck: Record<string, Luck>;
  generatedAt: number;
}

const WEIGHTS: { key: keyof TeamRankings; label: string; weight: number; higherBetter: boolean }[] = [
  { key: "netRtg", label: "Net rating", weight: 0.3, higherBetter: true },
  { key: "offRtg", label: "Offensive rating", weight: 0.15, higherBetter: true },
  { key: "defRtg", label: "Defensive rating", weight: 0.2, higherBetter: false },
  { key: "efg", label: "eFG%", weight: 0.12, higherBetter: true },
  { key: "tovPct", label: "Palle perse", weight: 0.08, higherBetter: false },
  { key: "orb", label: "Rimbalzi offensivi", weight: 0.07, higherBetter: true },
  { key: "astTo", label: "Assist/perse", weight: 0.04, higherBetter: true },
  { key: "ftRate", label: "Free throw rate", weight: 0.04, higherBetter: true },
];

export const PI_WEIGHTS = WEIGHTS;

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const i = cursor++;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}

function rank(values: number[], value: number, higherBetter: boolean): RankScore {
  const n = values.length;
  if (n <= 1) return { value, pct: 0.5, rank: 1, of: n };
  const better = values.filter((v) => (higherBetter ? v > value : v < value)).length;
  const equal = values.filter((v) => v === value).length;
  return {
    value,
    pct: Math.max(0, Math.min(1, 1 - (better + equal * 0.5) / (n - 1))),
    rank: better + 1,
    of: n,
  };
}

function pythagorean(metrics: TeamMetrics): Luck {
  const k = 14;
  const pf = Math.pow(Math.max(metrics.pf, 1), k);
  const pa = Math.pow(Math.max(metrics.pa, 1), k);
  const pythPct = pf / (pf + pa);
  const gp = Math.max(metrics.gp, 1);
  const expectedWins = pythPct * gp;
  return {
    expectedWins: Math.round(expectedWins * 10) / 10,
    delta: Math.round((metrics.season.wins - expectedWins) * 10) / 10,
    pythPct,
  };
}

let cache: { at: number; table: LeagueTable } | null = null;

export async function getLeagueTable(force = false): Promise<LeagueTable> {
  if (!force && cache && Date.now() - cache.at < 8 * 60_000) return cache.table;

  const [refsList, standings] = await Promise.all([getTeams(), getStandings()]);
  const refs: Record<string, TeamRef> = Object.fromEntries(refsList.map((r) => [r.id, r]));
  const ids = refsList.map((r) => r.id);

  const metrics = await mapLimit(ids, 7, async (id) => {
    const stats = await getTeamStats(id);
    return buildMetrics(refs[id], stats, standings[id]);
  });

  const teams = metrics.filter((m) => m.gp > 0);
  const league = leagueFromStandings(standings);

  const values = {
    netRtg: teams.map((t) => t.netRtg),
    offRtg: teams.map((t) => t.offRtg),
    defRtg: teams.map((t) => t.defRtg),
    efg: teams.map((t) => t.efg),
    tovPct: teams.map((t) => t.tovPct),
    orb: teams.map((t) => t.orb),
    astTo: teams.map((t) => t.astTo),
    ftRate: teams.map((t) => t.ftRate),
    threeRate: teams.map((t) => t.threeRate),
    ts: teams.map((t) => t.ts),
    astPct: teams.map((t) => t.astPct),
    threePct: teams.map((t) => t.threePct),
    ptsPerShot: teams.map((t) => t.ptsPerShot),
    steals: teams.map((t) => t.steals),
    blocks: teams.map((t) => t.blocks),
    fouls: teams.map((t) => t.fouls),
    pressure: teams.map((t) => t.steals + t.blocks),
    pace: teams.map((t) => t.pace),
  };

  const rankings: Record<string, TeamRankings> = {};
  const pi: Record<string, number> = {};
  const luck: Record<string, Luck> = {};

  for (const t of teams) {
    const r = {
      netRtg: rank(values.netRtg, t.netRtg, true),
      offRtg: rank(values.offRtg, t.offRtg, true),
      defRtg: rank(values.defRtg, t.defRtg, false),
      efg: rank(values.efg, t.efg, true),
      tovPct: rank(values.tovPct, t.tovPct, false),
      orb: rank(values.orb, t.orb, true),
      astTo: rank(values.astTo, t.astTo, true),
      ftRate: rank(values.ftRate, t.ftRate, true),
      threeRate: rank(values.threeRate, t.threeRate, true),
      ts: rank(values.ts, t.ts, true),
      astPct: rank(values.astPct, t.astPct, true),
      threePct: rank(values.threePct, t.threePct, true),
      ptsPerShot: rank(values.ptsPerShot, t.ptsPerShot, true),
      steals: rank(values.steals, t.steals, true),
      blocks: rank(values.blocks, t.blocks, true),
      fouls: rank(values.fouls, t.fouls, false),
      pressure: rank(values.pressure, t.steals + t.blocks, true),
      pace: rank(values.pace, t.pace, true),
    };
    rankings[t.team.id] = r;
    pi[t.team.id] = Math.round(WEIGHTS.reduce((sum, w) => sum + r[w.key].pct * w.weight, 0) * 100);
    luck[t.team.id] = pythagorean(t);
  }

  const table: LeagueTable = {
    teams: teams.sort((a, b) => (pi[b.team.id] ?? 0) - (pi[a.team.id] ?? 0)),
    byId: Object.fromEntries(teams.map((t) => [t.team.id, t])),
    refs,
    league,
    rankings,
    pi,
    luck,
    generatedAt: Date.now(),
  };
  cache = { at: Date.now(), table };
  return table;
}

export function piComponents(rankings: TeamRankings) {
  return WEIGHTS.map((w) => ({
    key: w.key,
    label: w.label,
    weight: w.weight,
    pct: rankings[w.key].pct,
    value: rankings[w.key].value,
    rank: rankings[w.key].rank,
    of: rankings[w.key].of,
    higherBetter: w.higherBetter,
  }));
}

export interface LeaderRow {
  teamId: string;
  name: string;
  abbr: string;
  logo: string;
  value: number;
  extra?: string;
}

export function leaders(
  table: LeagueTable,
  pick: (m: TeamMetrics) => number,
  opts: { direction?: "desc" | "asc"; limit?: number; extra?: (m: TeamMetrics) => string } = {},
): LeaderRow[] {
  const dir = opts.direction ?? "desc";
  return [...table.teams]
    .sort((a, b) => (dir === "desc" ? pick(b) - pick(a) : pick(a) - pick(b)))
    .slice(0, opts.limit ?? 5)
    .map((m) => ({
      teamId: m.team.id,
      name: m.team.shortName,
      abbr: m.team.abbr,
      logo: m.team.logo,
      value: pick(m),
      extra: opts.extra?.(m),
    }));
}
