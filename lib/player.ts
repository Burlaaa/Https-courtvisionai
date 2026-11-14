import {
  getAthleteCore,
  getAthleteOverview,
  getAthleteSummary,
  getRoster,
  getTeams,
  searchEspnPlayers,
  type ContractYear,
  type Json,
  type PlayerContract,
  type RosterPlayer,
} from "./euroleague";
import { clamp, round, type TeamMetrics } from "./analytics";

export interface PlayerSeason {
  gp: number;
  min: number;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number;
  fgPct: number;
  tpPct: number;
  ftPct: number;
}

export interface PlayerGameLine {
  eventId: string;
  date?: string;
  opponent?: string;
  result?: string;
  min: number;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  fgPct: number;
  tpPct: number;
  ftPct: number;
  impact: number;
}

export interface PlayerProfile {
  id: string;
  name: string;
  shortName: string;
  teamId?: string;
  teamName?: string;
  teamAbbr?: string;
  teamLogo?: string;
  position?: string;
  jersey?: string;
  age?: number;
  height?: string;
  weight?: string;
  experience?: number;
  birthPlace?: string;
  headshot?: string;
  season: PlayerSeason | null;
  seasonLabel?: string;
  career: PlayerSeason | null;
  pi: number | null;
  games: PlayerGameLine[];
}

function toMap(names: string[], values: unknown[]): Record<string, number> {
  const out: Record<string, number> = {};
  names.forEach((n, i) => {
    const v = Number(values?.[i]);
    if (Number.isFinite(v)) out[n] = v;
  });
  return out;
}

function splitToSeason(names: string[], values: unknown[]): PlayerSeason | null {
  if (!names?.length || !values?.length) return null;
  const m = toMap(names, values);
  return {
    gp: m.gamesPlayed ?? 0,
    min: m.avgMinutes ?? 0,
    pts: m.avgPoints ?? 0,
    reb: m.avgRebounds ?? 0,
    ast: m.avgAssists ?? 0,
    stl: m.avgSteals ?? 0,
    blk: m.avgBlocks ?? 0,
    tov: m.avgTurnovers ?? 0,
    pf: m.avgFouls ?? 0,
    fgPct: m.fieldGoalPct ?? 0,
    tpPct: m.threePointPct ?? 0,
    ftPct: m.freeThrowPct ?? 0,
  };
}

/** Weighted per-game impact: the basis of the Performance Index. */
export function playerImpact(s: PlayerSeason): number {
  return s.pts + 1.2 * s.reb + 1.5 * s.ast + 2 * s.stl + 2 * s.blk - 1.2 * s.tov;
}

/**
 * Performance Index 0-100.
 * Counting stats are normalised on a ~45 impact scale, with a small efficiency bonus/penalty.
 */
export function playerPI(s: PlayerSeason | null): number | null {
  if (!s || s.gp < 1) return null;
  const impact = playerImpact(s);
  const eff = (s.fgPct - 45) * 0.35 + (s.tpPct - 35) * 0.18 + (s.ftPct - 75) * 0.05;
  return clamp(Math.round((impact / 45) * 100 + eff * 0.9), 0, 100);
}

export function seasonFromOverview(ov: Json): { season: PlayerSeason | null; career: PlayerSeason | null; label?: string } {
  const stats = ov?.statistics;
  if (!stats) return { season: null, career: null };
  const names: string[] = stats.names ?? [];
  const splits: Json[] = stats.splits ?? [];
  const current = splits.find((s) => /regular/i.test(String(s?.displayName))) ?? splits[0];
  const careerSplit = splits.find((s) => /career/i.test(String(s?.displayName)));
  return {
    season: current ? splitToSeason(names, current.stats ?? []) : null,
    career: careerSplit ? splitToSeason(names, careerSplit.stats ?? []) : null,
    label: stats.displayName,
  };
}

export function gameLogFromOverview(ov: Json): PlayerGameLine[] {
  const groups: Json[] = ov?.gameLog?.statistics ?? [];
  const group = groups[0];
  if (!group) return [];
  const names: string[] = group.names ?? [];
  const events: Json[] = group.events ?? [];
  return events
    .map((ev) => {
      const stats: unknown[] = ev?.stats ?? [];
      if (!stats.length) return null;
      const m = toMap(names, stats);
      const season: PlayerSeason = {
        gp: 1,
        min: m.minutes ?? 0,
        pts: m.points ?? 0,
        reb: m.totalRebounds ?? 0,
        ast: m.assists ?? 0,
        stl: m.steals ?? 0,
        blk: m.blocks ?? 0,
        tov: m.turnovers ?? 0,
        pf: m.fouls ?? 0,
        fgPct: m.fieldGoalPct ?? 0,
        tpPct: m.threePointPct ?? 0,
        ftPct: m.freeThrowPct ?? 0,
      };
      return {
        eventId: String(ev?.eventId ?? ""),
        date: ev?.gameDate ?? ev?.date,
        opponent: ev?.opponent?.abbreviation ?? ev?.opponent?.displayName,
        result: ev?.gameResult,
        min: season.min,
        pts: season.pts,
        reb: season.reb,
        ast: season.ast,
        stl: season.stl,
        blk: season.blk,
        tov: season.tov,
        fgPct: season.fgPct,
        tpPct: season.tpPct,
        ftPct: season.ftPct,
        impact: round(playerImpact(season), 1),
      } as PlayerGameLine;
    })
    .filter(Boolean) as PlayerGameLine[];
}

async function getPlayerProfileUncached(athleteId: string): Promise<PlayerProfile | null> {
  const [summary, core, overview] = await Promise.all([
    getAthleteSummary(athleteId),
    getAthleteCore(athleteId),
    getAthleteOverview(athleteId),
  ]);

  const a = summary?.athlete;
  if (!a && !core) return null;

  const team = a?.team ?? {};
  const coreTeamRef = String(core?.team?.$ref ?? "");
  const teamId =
    (a?.teamId ? String(a.teamId) : undefined) ??
    (team?.id ? String(team.id) : undefined) ??
    (core?.team?.id ? String(core.team.id) : undefined) ??
    coreTeamRef.match(/teams\/(\d+)/)?.[1];

  const { season, career, label } = seasonFromOverview(overview);
  const games = gameLogFromOverview(overview);

  return {
    id: athleteId,
    name: a?.displayName ?? core?.displayName ?? "—",
    shortName: a?.shortName ?? a?.displayName ?? core?.shortName ?? "—",
    teamId,
    teamName:
      team?.displayName ?? team?.name ?? a?.teamName ?? core?.team?.displayName ?? core?.team?.name,
    teamAbbr: team?.abbreviation ?? a?.teamShortName ?? core?.team?.abbreviation,
    teamLogo:
      team?.logo ??
      team?.logos?.[0]?.href ??
      a?.teamLogos?.[0]?.href ??
      core?.team?.logo ??
      core?.team?.logos?.[0]?.href,
    position: a?.position?.abbreviation ?? core?.position?.abbreviation,
    jersey: a?.jersey ?? core?.jersey,
    age: a?.age ?? core?.age,
    height: a?.displayHeight ?? core?.displayHeight,
    weight: a?.displayWeight ?? core?.displayWeight,
    experience: a?.experience?.years ?? core?.experience?.years,
    birthPlace:
      a?.displayBirthPlace ??
      ([core?.birthPlace?.city, core?.birthPlace?.state].filter(Boolean).join(", ") || undefined),
    headshot: a?.headshot?.href ?? core?.headshot?.href,
    season,
    seasonLabel: label,
    career,
    pi: playerPI(season),
    games,
  };
}

/** Fallback contract from the EuroLeague roster: the core host is not reachable from Workers. */
export async function contractFromRoster(teamId: string, athleteId: string): Promise<PlayerContract | null> {
  const roster = await getRoster(teamId);
  const p = roster.find((r) => r.id === athleteId);
  if (!p || !p.salary) return null;

  const years = Math.max(1, p.yearsRemaining ?? 1);
  const year: ContractYear = {
    season: new Date().getFullYear(),
    salary: p.salary,
    yearsRemaining: years,
    optionType: p.optionType ?? 0,
    active: true,
    tradeKicker: p.tradeKicker ?? 0,
    teamId,
  };

  return {
    athleteId,
    years: [year],
    totalRemaining: p.salary * years,
    current: year,
  };
}

/* -------------------------------------------------------------- index ----- */

export interface PlayerIndexEntry {
  id: string;
  name: string;
  teamAbbr: string;
  teamName: string;
  teamLogo: string;
  position?: string;
  salary?: number;
  yearsRemaining?: number;
  age?: number;
  experience?: number;
  headshot?: string;
}

export interface PlayerIndex {
  players: PlayerIndexEntry[];
  generatedAt: number;
}

let indexCache: { at: number; data: PlayerIndexEntry[] } | null = null;

export async function getPlayerIndex(): Promise<PlayerIndexEntry[]> {
  if (indexCache && Date.now() - indexCache.at < 30 * 60_000) {
    return indexCache.data;
  }
  const teams = await getTeams();
  const rosters: { team: (typeof teams)[number]; roster: RosterPlayer[] }[] = [];
  let cursor = 0;
  const workers = Array.from({ length: 6 }, async () => {
    while (cursor < teams.length) {
      const team = teams[cursor++];
      const roster = await getRoster(team.id);
      rosters.push({ team, roster });
    }
  });
  await Promise.all(workers);

  const players: PlayerIndexEntry[] = rosters.flatMap(({ team, roster }) =>
    roster.map((p) => ({
      id: p.id,
      name: p.name,
      teamAbbr: team.abbr,
      teamName: team.shortName,
      teamLogo: team.logo,
      position: p.position,
      salary: p.salary,
      yearsRemaining: p.yearsRemaining,
      age: p.age,
      experience: p.experience,
      headshot: p.headshot,
    })),
  );

  players.sort((a, b) => (b.salary ?? 0) - (a.salary ?? 0));
  // Never cache an empty result: a transient EuroLeague failure would otherwise
  // make all named-player questions fail for the next 30 minutes.
  if (players.length) indexCache = { at: Date.now(), data: players };
  return players;
}

/** Resolve a name without requiring the complete 30-roster index. */
export async function searchPlayersByName(query: string): Promise<PlayerIndexEntry[]> {
  const found = await searchEspnPlayers(query);
  return found.map((p) => ({
    id: p.id,
    name: p.name,
    teamAbbr: "",
    teamName: p.teamName ?? "EuroLeague",
    teamLogo: "",
    headshot: p.headshot,
  }));
}

/* ------------------------------------------------------------ team roster -- */

export interface RosterWithStats extends RosterPlayer {
  season: PlayerSeason | null;
  pi: number | null;
}

const rosterStatsCache = new Map<string, { at: number; data: RosterWithStats[] }>();

export async function getRosterWithStats(teamId: string, limit = 9): Promise<RosterWithStats[]> {
  const cacheKey = `${teamId}:${limit}`;
  const hit = rosterStatsCache.get(cacheKey);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.data;
  const data = await loadRosterWithStats(teamId, limit);
  if (rosterStatsCache.size > 30) rosterStatsCache.clear();
  rosterStatsCache.set(cacheKey, { at: Date.now(), data });
  return data;
}

async function loadRosterWithStats(teamId: string, limit = 9): Promise<RosterWithStats[]> {
  const roster = await getRoster(teamId);
  const candidates = roster
    .filter((p) => (p.experience ?? 0) >= 0)
    .sort((a, b) => (b.salary ?? 0) - (a.salary ?? 0))
    .slice(0, limit);

  const out: RosterWithStats[] = [];
  let cursor = 0;
  const workers = Array.from({ length: 5 }, async () => {
    while (cursor < candidates.length) {
      const p = candidates[cursor++];
      const overview = await getAthleteOverview(p.id);
      const { season } = seasonFromOverview(overview);
      out.push({ ...p, season, pi: playerPI(season) });
    }
  });
  await Promise.all(workers);

  return out.sort((a, b) => (b.pi ?? -1) - (a.pi ?? -1));
}

export function teamPayroll(roster: RosterPlayer[]) {
  const paid = roster.filter((p) => (p.salary ?? 0) > 0);
  const total = paid.reduce((s, p) => s + (p.salary ?? 0), 0);
  return { total, count: paid.length, top: paid.sort((a, b) => (b.salary ?? 0) - (a.salary ?? 0))[0] };
}

export function ratingsNote(metrics: TeamMetrics): string {
  return `ORtg ${metrics.offRtg.toFixed(1)} · DRtg ${metrics.defRtg.toFixed(1)} · Net ${metrics.netRtg > 0 ? "+" : ""}${metrics.netRtg.toFixed(1)}`;
}

/** Profile pages request the same athlete twice (metadata + body). */
const profileCache = new Map<string, { at: number; data: PlayerProfile | null }>();

export async function getPlayerProfile(athleteId: string): Promise<PlayerProfile | null> {
  const hit = profileCache.get(athleteId);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.data;
  const data = await getPlayerProfileUncached(athleteId);
  if (profileCache.size > 60) profileCache.clear();
  profileCache.set(athleteId, { at: Date.now(), data });
  return data;
}
