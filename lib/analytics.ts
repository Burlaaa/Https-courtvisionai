import type { Json, TeamRef, TeamSeason } from "./euroleague";
import { getGameSummary, getLastGameId, getTeamSchedule } from "./euroleague";
import { buildHighlights, type Highlight } from "./highlights";

export const HOOP = { x: 25, y: 0.24 };
export const FT_PER_UNIT = 0.9815;
export const HOME_COURT = 2.7;
export const SIGMA_MARGIN = 11.2;

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const pct = (a: number, b: number) => (b ? a / b : 0);
export const safe = (n: number, fallback = 0) => (Number.isFinite(n) ? n : fallback);
export const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

export function shotDistance(x: number, y: number): number {
  return Math.hypot(x - HOOP.x, y - HOOP.y) * FT_PER_UNIT;
}

/* ------------------------------------------------------------- metrics --- */

export interface TeamMetrics {
  team: TeamRef;
  season: TeamSeason;
  gp: number;
  pace: number;
  offRtg: number;
  defRtg: number;
  netRtg: number;
  pf: number;
  pa: number;
  diff: number;
  winPct: number;
  efg: number;
  ts: number;
  threeRate: number;
  ftRate: number;
  tovPct: number;
  astTo: number;
  fgPct: number;
  threePct: number;
  ftPct: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  orb: number;
  drb: number;
  fga: number;
  fta: number;
  tpa: number;
  tpm: number;
  fgm: number;
  ftm: number;
  turnovers: number;
  fouls: number;
  astPct: number;
  ptsPerShot: number;
  source: "stats" | "standings";
}

// EuroLeague: ~74 possessi per squadra a partita (40 minuti).
const LEAGUE_PACE = 74.5;

export function buildMetrics(
  team: TeamRef,
  stats: Record<string, number>,
  season: TeamSeason | undefined,
): TeamMetrics {
  const gp = Math.max(stats.gamesPlayed ?? season?.gp ?? 0, 1);
  const hasStats = Object.keys(stats).length > 3 && (stats.avgFieldGoalsAttempted ?? 0) > 0;

  const fga = stats.avgFieldGoalsAttempted ?? 0;
  const fta = stats.avgFreeThrowsAttempted ?? 0;
  const orb = stats.avgOffensiveRebounds ?? 0;
  const drb = stats.avgDefensiveRebounds ?? 0;
  const tov = stats.avgTurnovers ?? 0;
  const fgm = stats.avgFieldGoalsMade ?? 0;
  const ftm = stats.avgFreeThrowsMade ?? 0;
  const fouls = stats.avgFouls ?? 0;
  const tpm = stats.avgThreePointFieldGoalsMade ?? 0;
  const tpa = stats.avgThreePointFieldGoalsAttempted ?? 0;
  const pts = stats.avgPoints ?? season?.pf ?? 0;
  const pa = season?.pa ?? pts;

  const poss = hasStats ? fga + 0.44 * fta - orb + tov : LEAGUE_PACE;
  const pace = clamp(poss > 40 ? poss : LEAGUE_PACE, 60, 92);
  const offRtg = (pts / pace) * 100;
  const defRtg = (pa / pace) * 100;

  return {
    team,
    season: season ?? {
      teamId: team.id,
      wins: 0,
      losses: 0,
      winPct: 0,
      pf: pts,
      pa,
      diff: pts - pa,
      streak: "—",
      gp,
    },
    gp,
    pace,
    offRtg: safe(offRtg),
    defRtg: safe(defRtg),
    netRtg: safe(offRtg - defRtg),
    pf: pts,
    pa,
    diff: season?.diff ?? pts - pa,
    winPct: season?.winPct ?? 0,
    efg: hasStats ? pct(fgm + 0.5 * tpm, fga) : 0.52,
    ts: hasStats ? pct(pts, 2 * (fga + 0.44 * fta)) : 0.56,
    threeRate: hasStats ? pct(tpa, fga) : 0.35,
    ftRate: hasStats ? pct(fta, fga) : 0.24,
    tovPct: hasStats ? pct(tov, pace) : 0.13,
    astTo: hasStats ? pct(stats.avgAssists ?? 0, tov) : 1.6,
    fgPct: (stats.fieldGoalPct ?? 45) / 100,
    threePct: (stats.threePointPct ?? 35) / 100,
    ftPct: (stats.freeThrowPct ?? 76) / 100,
    rebounds: stats.avgRebounds ?? 0,
    assists: stats.avgAssists ?? 0,
    steals: stats.avgSteals ?? 0,
    blocks: stats.avgBlocks ?? 0,
    orb,
    drb,
    fga,
    fta,
    tpa,
    tpm,
    fgm,
    ftm,
    turnovers: tov,
    fouls,
    astPct: hasStats ? pct(stats.avgAssists ?? 0, Math.max(fgm, 1)) : 0.6,
    ptsPerShot: hasStats ? safe(pts / Math.max(fga, 1)) : 1.1,
    source: hasStats ? "stats" : "standings",
  };
}

/* ------------------------------------------------------------ shot data --- */

export type Zone = "rim" | "paint" | "mid" | "corner3" | "wing3" | "top3" | "heave";

export const ZONE_LABEL: Record<Zone, string> = {
  rim: "Ferro",
  paint: "Pitturato",
  mid: "Medio raggio",
  corner3: "Angolo da 3",
  wing3: "Ala da 3",
  top3: "Frontale da 3",
  heave: "Preghiera",
};

export function classifyZone(x: number, y: number, points: number): Zone {
  const d = shotDistance(x, y);
  if (d > 45) return "heave";
  if (points === 3) {
    const lateral = Math.abs(x - HOOP.x);
    if (lateral >= 21.5) return "corner3";
    if (lateral <= 8.5) return "top3";
    return "wing3";
  }
  if (d <= 4.2) return "rim";
  if (d <= 9.5 || (Math.abs(x - HOOP.x) <= 8 && y <= 19)) return "paint";
  return "mid";
}

export interface Shot {
  x: number;
  y: number;
  made: boolean;
  points: number;
  zone: Zone;
  distance: number;
  period: number;
  athleteId?: string;
  typeLabel: string;
  text: string;
}

const SHOT_TYPE_RULES: { test: RegExp; label: string }[] = [
  { test: /dunk/i, label: "Dunk" },
  { test: /layup|finger roll/i, label: "Layup" },
  { test: /hook/i, label: "Gancio" },
  { test: /tip/i, label: "Tip-in" },
  { test: /fade ?away|step ?back|turnaround|pullup|pull-up|jumper|jump shot/i, label: "Tiro dal palleggio" },
  { test: /shot/i, label: "Tiro statico" },
];

export function shotType(play: Json): string {
  const label = String(play?.type?.text ?? "");
  for (const rule of SHOT_TYPE_RULES) if (rule.test.test(label)) return rule.label;
  return "Altro";
}

function validCoord(c: Json): { x: number; y: number } | null {
  const x = c?.x;
  const y = c?.y;
  if (typeof x !== "number" || typeof y !== "number") return null;
  if (Math.abs(x) > 200 || Math.abs(y) > 200) return null;
  if (y < -6 || y > 95) return null;
  return { x, y };
}

export function extractShots(plays: Json[], teamId: string): Shot[] {
  const shots: Shot[] = [];
  for (const p of plays ?? []) {
    if (String(p?.team?.id) !== teamId) continue;
    if (!p?.shootingPlay) continue;
    const pts = Number(p?.pointsAttempted ?? 0);
    if (pts !== 2 && pts !== 3) continue;
    const c = validCoord(p?.coordinate);
    if (!c) continue;
    shots.push({
      x: c.x,
      y: c.y,
      made: Boolean(p?.scoringPlay),
      points: pts,
      zone: classifyZone(c.x, c.y, pts),
      distance: shotDistance(c.x, c.y),
      period: Number(p?.period?.number ?? 0),
      athleteId: p?.participants?.[0]?.athlete?.id ? String(p.participants[0].athlete.id) : undefined,
      typeLabel: shotType(p),
      text: String(p?.text ?? ""),
    });
  }
  return shots;
}

export interface ZoneStat {
  zone: Zone;
  attempts: number;
  makes: number;
  points: number;
  fgPct: number;
  efg: number;
  share: number;
}

export function zoneBreakdown(shots: Shot[]): ZoneStat[] {
  const order: Zone[] = ["rim", "paint", "mid", "corner3", "wing3", "top3", "heave"];
  const total = shots.length || 1;
  return order
    .map((zone) => {
      const inZone = shots.filter((s) => s.zone === zone);
      const makes = inZone.filter((s) => s.made).length;
      const attempts = inZone.length;
      const points = inZone.reduce((acc, s) => acc + (s.made ? s.points : 0), 0);
      return {
        zone,
        attempts,
        makes,
        points,
        fgPct: pct(makes, attempts),
        efg: attempts ? points / (2 * attempts) : 0,
        share: attempts / total,
      };
    })
    .filter((z) => z.attempts > 0);
}

export interface PlayTypeStat {
  label: string;
  attempts: number;
  makes: number;
  points: number;
  ppp: number;
  fgPct: number;
}

export interface PbpStats {
  possessions: number;
  fga: number;
  fgm: number;
  tpa: number;
  tpm: number;
  points: number;
  paintPoints: number;
  fastBreakPoints: number;
  assists: number;
  turnovers: number;
  steals: number;
  blocks: number;
  shots: Shot[];
  zones: ZoneStat[];
  playTypes: PlayTypeStat[];
  assistedShares: number;
  quarters: { period: number; points: number }[];
  biggestRun: number;
}

export function parseTeamPlays(plays: Json[], teamId: string): PbpStats {
  const teamPlays = (plays ?? []).filter((p) => String(p?.team?.id) === teamId);
  const shots = extractShots(plays, teamId);

  let assists = 0;
  let turnovers = 0;
  let steals = 0;
  let blocks = 0;
  let paintPoints = 0;
  let fastBreakPoints = 0;
  let assisted = 0;
  let fgm = 0;

  const typeMap = new Map<string, { attempts: number; makes: number; points: number }>();
  const quarters = new Map<number, number>();
  const runByPeriod = new Map<number, number>();
  let biggestRun = 0;

  for (const p of teamPlays) {
    const text = String(p?.text ?? "");
    const typeText = String(p?.type?.text ?? "");
    const period = Number(p?.period?.number ?? 0);
    const score = Number(p?.scoreValue ?? 0);

    if (/\((?<who>[^()]+) assists?\)/.test(text)) assists += 1;
    if (/turnover/i.test(typeText)) turnovers += 1;
    if (/steal/i.test(text)) steals += 1;
    if (/blocks?/i.test(text) && !/blocked/i.test(text)) blocks += 1;

    if (p?.shootingPlay) {
      const pts = Number(p?.pointsAttempted ?? 0);
      if (pts === 2 || pts === 3) {
        const label = shotType(p);
        const bucket = typeMap.get(label) ?? { attempts: 0, makes: 0, points: 0 };
        bucket.attempts += 1;
        if (p?.scoringPlay) {
          bucket.makes += 1;
          bucket.points += score;
          fgm += 1;
          assisted += /assists?\)/.test(text) ? 1 : 0;
        }
        typeMap.set(label, bucket);
      }
    }

    if (p?.scoringPlay) {
      quarters.set(period, (quarters.get(period) ?? 0) + score);
      const run = (runByPeriod.get(period) ?? 0) + score;
      runByPeriod.set(period, run);
      biggestRun = Math.max(biggestRun, run);
    }
  }

  const fga = shots.length;
  const tpa = shots.filter((s) => s.points === 3).length;
  const tpm = shots.filter((s) => s.points === 3 && s.made).length;
  const points = shots.reduce((acc, s) => acc + (s.made ? s.points : 0), 0);
  // Punti in area dalle coordinate reali del tiro, non dal testo del play-by-play.
  paintPoints = shots
    .filter((s) => s.made && (s.zone === "rim" || s.zone === "paint"))
    .reduce((acc, s) => acc + s.points, 0);
  fastBreakPoints = teamPlays
    .filter((p) => p?.fastBreak && p?.scoringPlay)
    .reduce((acc, p) => acc + Number(p?.scoreValue ?? 0), 0);

  const playTypes: PlayTypeStat[] = [...typeMap.entries()]
    .map(([label, v]) => ({
      label,
      attempts: v.attempts,
      makes: v.makes,
      points: v.points,
      ppp: pct(v.points, v.attempts),
      fgPct: pct(v.makes, v.attempts),
    }))
    .sort((a, b) => b.attempts - a.attempts);

  return {
    possessions: fga + turnovers,
    fga,
    fgm,
    tpa,
    tpm,
    points,
    paintPoints,
    fastBreakPoints,
    assists,
    turnovers,
    steals,
    blocks,
    shots,
    zones: zoneBreakdown(shots),
    playTypes,
    assistedShares: pct(assisted, fgm),
    quarters: [...quarters.entries()].map(([period, points]) => ({ period, points })).sort((a, b) => a.period - b.period),
    biggestRun,
  };
}

/* ----------------------------------------------------------- box score --- */

export interface BoxPlayer {
  id: string;
  name: string;
  headshot?: string;
  minutes: number;
  points: number;
  rebounds: number;
  assists: number;
  plusMinus?: number;
  starter?: boolean;
}

export function boxPlayers(summary: Json, teamId: string): BoxPlayer[] {
  const team = (summary?.boxscore?.players ?? []).find((t: Json) => String(t?.team?.id) === teamId);
  const stat = team?.statistics?.[0];
  if (!stat) return [];
  const keys: string[] = stat.keys ?? [];
  const idx = (name: string) => keys.indexOf(name);
  const at = (stats: string[], name: string) => {
    const i = idx(name);
    if (i < 0) return 0;
    const v = Number(stats?.[i]);
    return Number.isFinite(v) ? v : 0;
  };
  return (stat.athletes ?? []).map((a: Json) => {
    const stats: string[] = a?.stats ?? [];
    const minutesRaw = idx("minutes") >= 0 ? stats[idx("minutes")] : "0";
    return {
      id: String(a?.athlete?.id ?? ""),
      name: a?.athlete?.displayName ?? "—",
      headshot: a?.athlete?.headshot?.href,
      minutes: Number(String(minutesRaw).replace(":", ".")) || 0,
      points: at(stats, "points"),
      rebounds: at(stats, "rebounds"),
      assists: at(stats, "assists"),
      plusMinus: idx("plusMinus") >= 0 ? at(stats, "plusMinus") : undefined,
      starter: Boolean(a?.starter),
    };
  });
}

export function teamBoxStats(summary: Json, teamId: string): Record<string, number> {
  const team = (summary?.boxscore?.teams ?? []).find((t: Json) => String(t?.team?.id) === teamId);
  const out: Record<string, number> = {};
  for (const s of team?.statistics ?? []) {
    const v = Number(s?.value);
    if (Number.isFinite(v)) out[s.name] = v;
  }
  return out;
}

/* ------------------------------------------------------------- recent ----- */

export interface RecentGame {
  gameId: string;
  date: string;
  opponent?: { id: string; name: string; abbr: string; logo: string };
  isHome: boolean;
  teamScore: number;
  oppScore: number;
  won: boolean;
  shots: Shot[];
  pbp: PbpStats;
  box: Record<string, number>;
  players: BoxPlayer[];
  heat: number[][];
  highlights: Highlight[];
}

export const HEAT_COLS = 42;
export const HEAT_ROWS = 40;
export const COURT_TOP = 42.5;
export const COURT_BOTTOM = -4.5;

export function buildHeatGrid(shots: Shot[], cols = HEAT_COLS, rows = HEAT_ROWS): number[][] {
  const grid: number[][] = Array.from({ length: rows }, () => Array(cols).fill(0));
  const height = COURT_TOP - COURT_BOTTOM;
  for (const s of shots) {
    if (s.y > COURT_TOP || s.y < COURT_BOTTOM - 2) continue;
    const col = Math.floor(clamp((s.x / 50) * cols, 0, cols - 1));
    const row = Math.floor(clamp(((COURT_TOP - s.y) / height) * rows, 0, rows - 1));
    grid[row][col] += s.made ? 1.25 : 0.85;
  }
  // small gaussian-ish blur so the map reads as density, not noise
  const blurred: number[][] = grid.map((r) => r.slice());
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const rr = Math.min(rows - 1, Math.max(0, r + dr));
          const cc = Math.min(cols - 1, Math.max(0, c + dc));
          sum += grid[rr][cc] * (dr === 0 && dc === 0 ? 1 : 0.55);
        }
      }
      blurred[r][c] = sum;
    }
  }
  const max = Math.max(...blurred.flat(), 1);
  return blurred.map((r) => r.map((v) => v / max));
}

export function recentFromSummary(summary: Json, teamId: string, gameId: string): RecentGame | null {
  const comp = summary?.header?.competitions?.[0];
  const competitors: Json[] = comp?.competitors ?? [];
  const me = competitors.find((c) => String(c?.team?.id) === teamId);
  if (!me) return null;
  const opp = competitors.find((c) => String(c?.team?.id) !== teamId);
  const plays: Json[] = summary?.plays ?? [];
  const pbp = parseTeamPlays(plays, teamId);

  return {
    gameId,
    date: comp?.date ?? "",
    opponent: opp
      ? {
          id: String(opp.team?.id ?? ""),
          name: opp.team?.shortDisplayName ?? opp.team?.displayName ?? "—",
          abbr: opp.team?.abbreviation ?? "",
          logo: opp.team?.logo ?? "",
        }
      : undefined,
    isHome: me?.homeAway === "home",
    teamScore: Number(me?.score ?? 0),
    oppScore: Number(opp?.score ?? 0),
    won: Boolean(me?.winner),
    shots: pbp.shots,
    pbp,
    box: teamBoxStats(summary, teamId),
    players: boxPlayers(summary, teamId).sort((a, b) => b.minutes - a.minutes),
    heat: buildHeatGrid(pbp.shots),
    highlights: buildHighlights(summary, { teamId, limit: 14 }),
  };
}

export async function getRecentGame(teamId: string, before?: string): Promise<RecentGame | null> {
  const gameId = await getLastGameId(teamId, before);
  if (!gameId) return null;
  const summary = await getGameSummary(gameId);
  if (!summary) return null;
  return recentFromSummary(summary, teamId, gameId);
}

/** Last N completed games with shot charts, box scores and highlights. */
const recentGamesCache = new Map<string, { at: number; data: RecentGame[] }>();

export async function getRecentGames(teamId: string, count = 3, before?: string): Promise<RecentGame[]> {
  const cacheKey = `${teamId}:${count}:${before ?? "now"}`;
  const hit = recentGamesCache.get(cacheKey);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.data;
  const data = await loadRecentGames(teamId, count, before);
  if (recentGamesCache.size > 40) recentGamesCache.clear();
  recentGamesCache.set(cacheKey, { at: Date.now(), data });
  return data;
}

async function loadRecentGames(teamId: string, count = 3, before?: string): Promise<RecentGame[]> {
  const events = await getTeamSchedule(teamId);
  const cutoff = before ? +new Date(before) : Date.now();
  const done = events
    .filter((e) => e.status.completed)
    .filter((e) => +new Date(e.date) < cutoff)
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
    .slice(0, Math.max(1, count));
  if (!done.length) return [];
  const summaries = await Promise.all(done.map((e) => getGameSummary(String(e.id), 3600)));
  return summaries
    .map((s, i) => (s ? recentFromSummary(s, teamId, String(done[i].id)) : null))
    .filter((g): g is RecentGame => Boolean(g));
}

export interface ShotAggregate {
  shots: Shot[];
  heat: number[][];
  zones: ZoneStat[];
  playTypes: PlayTypeStat[];
  games: number;
  attempts: number;
  makes: number;
  threeAttempts: number;
  threeMakes: number;
  points: number;
  paintPoints: number;
  fastBreakPoints: number;
  assists: number;
  turnovers: number;
}

/** Aggregates shots (and optionally one player's shots) across several games. */
export function aggregateShots(games: RecentGame[], athleteId?: string): ShotAggregate {
  const shots = games.flatMap((g) => (athleteId ? g.shots.filter((s) => s.athleteId === athleteId) : g.shots));
  const typeMap = new Map<string, { attempts: number; makes: number; points: number }>();

  for (const s of shots) {
    const bucket = typeMap.get(s.typeLabel) ?? { attempts: 0, makes: 0, points: 0 };
    bucket.attempts += 1;
    if (s.made) {
      bucket.makes += 1;
      bucket.points += s.points;
    }
    typeMap.set(s.typeLabel, bucket);
  }

  const isPlayer = Boolean(athleteId);

  return {
    shots,
    heat: buildHeatGrid(shots),
    zones: zoneBreakdown(shots),
    playTypes: [...typeMap.entries()]
      .map(([label, v]) => ({
        label,
        attempts: v.attempts,
        makes: v.makes,
        points: v.points,
        ppp: pct(v.points, v.attempts),
        fgPct: pct(v.makes, v.attempts),
      }))
      .sort((a, b) => b.attempts - a.attempts),
    games: games.length,
    attempts: shots.length,
    makes: shots.filter((s) => s.made).length,
    threeAttempts: shots.filter((s) => s.points === 3).length,
    threeMakes: shots.filter((s) => s.points === 3 && s.made).length,
    points: shots.reduce((acc, s) => acc + (s.made ? s.points : 0), 0),
    paintPoints: isPlayer ? 0 : games.reduce((acc, g) => acc + (g.box.pointsInPaint ?? g.pbp.paintPoints), 0),
    fastBreakPoints: isPlayer ? 0 : games.reduce((acc, g) => acc + (g.box.fastBreakPoints ?? g.pbp.fastBreakPoints), 0),
    assists: isPlayer ? 0 : games.reduce((acc, g) => acc + g.pbp.assists, 0),
    turnovers: isPlayer ? 0 : games.reduce((acc, g) => acc + g.pbp.turnovers, 0),
  };
}

/* --------------------------------------------------------- projection ----- */

export interface InjuryAdjustment {
  adj: number;
  out: { name: string; status: string }[];
}

export interface Projection {
  pace: number;
  possessions: number;
  homePts: number;
  awayPts: number;
  margin: number;
  total: number;
  rawHomePts: number;
  rawAwayPts: number;
  rawMargin: number;
  rawTotal: number;
  modelHomeProb: number;
  calibratedHomeProb: number;
  espnHomeProb?: number;
  homeProb: number;
  awayProb: number;
  sigma: number;
  calibrated: boolean;
  anchorWeight: number;
  injuryHome: InjuryAdjustment;
  injuryAway: InjuryAdjustment;
  adjustments: ProjectionAdjustment[];
}

export interface FormSplitLike {
  gp: number;
  wins: number;
  losses: number;
  pf: number;
  pa: number;
  margin: number;
}

export interface TeamFormLike {
  last5: FormSplitLike;
  last10: FormSplitLike;
  home: FormSplitLike;
  away: FormSplitLike;
  restDays?: number | null;
}

export interface ProjectionAdjustment {
  key: "form" | "homeAway" | "rest" | "news";
  label: string;
  home: number;
  away: number;
  note: string;
}

export interface LeagueAverages {
  off: number;
  def: number;
  pace: number;
  teams: number;
}

/** League scoring level, used to shrink early-season ratings toward the mean. */
export function leagueFromStandings(standings: Record<string, TeamSeason>): LeagueAverages {
  const rows = Object.values(standings).filter((t) => t.gp >= 3 && t.pf > 0 && t.pa > 0);
  if (!rows.length) return { off: 80.5, def: 80.5, pace: LEAGUE_PACE, teams: 0 };
  const avg = (f: (t: TeamSeason) => number) => rows.reduce((s, t) => s + f(t), 0) / rows.length;
  return { off: avg((t) => t.pf), def: avg((t) => t.pa), pace: LEAGUE_PACE, teams: rows.length };
}

export interface InjuryLike {
  name: string;
  status: string;
  teamId: string;
  // share of team scoring in the most recent game, when available
  recentShare?: number;
}

export function injuryImpact(injuries: InjuryLike[], teamId: string): InjuryAdjustment {
  let adj = 0;
  const out: { name: string; status: string }[] = [];
  for (const inj of injuries) {
    if (inj.teamId !== teamId) continue;
    const s = inj.status.toLowerCase();
    let weight = 0;
    if (s.includes("out") || s.includes("suspension")) weight = 1.2;
    else if (s.includes("doubtful") || s.includes("questionable") || s.includes("day-to-day") || s.includes("game-time"))
      weight = 0.5;
    if (!weight) continue;
    const share = inj.recentShare ?? 0;
    // players who were already contributing in the last game matter more
    adj += weight + share * 6;
    out.push({ name: inj.name, status: inj.status });
  }
  return { adj: Math.min(adj, 5), out };
}

export interface MarketAnchor {
  homeSpread?: number;
  total?: number;
}

/**
 * Project a game and then anchor it to the market.
 *
 * Two corrections keep the model sane on small samples:
 * 1. ratings are shrunk toward the league average (12-game prior);
 * 2. the disagreement with the closing line is only partially trusted (35%):
 *    a 5-8 game sample is not enough to move a line by 10 points.
 */
export function projectGame(
  home: TeamMetrics,
  away: TeamMetrics,
  opts: {
    espnHomeProb?: number;
    injuries?: InjuryLike[];
    market?: MarketAnchor;
    league?: LeagueAverages;
    anchorWeight?: number;
    forms?: { home: TeamFormLike; away: TeamFormLike };
    news?: { home: number; away: number };
  } = {},
): Projection {
  const league = opts.league ?? { off: 80.5, def: 80.5, pace: LEAGUE_PACE, teams: 0 };
  const possessions = (home.pace + away.pace) / 2;
  const K = 12;
  const shrink = (value: number, gp: number, base: number) => base + (value - base) * (gp / (gp + K));

  const offH = shrink(home.offRtg, home.gp, league.off);
  const defH = shrink(home.defRtg, home.gp, league.def);
  const offA = shrink(away.offRtg, away.gp, league.off);
  const defA = shrink(away.defRtg, away.gp, league.def);

  const injHome = injuryImpact(opts.injuries ?? [], home.team.id);
  const injAway = injuryImpact(opts.injuries ?? [], away.team.id);

  // Form, home/away splits, rest and news are deliberately small corrections.
  // They move a projection by points, not by tens of points, and are shown in
  // the UI so the number stays auditable instead of becoming a black box.
  const seasonMarginH = home.pf - home.pa;
  const seasonMarginA = away.pf - away.pa;
  const formH5 = opts.forms?.home.last5.gp ? opts.forms.home.last5.margin : seasonMarginH;
  const formA5 = opts.forms?.away.last5.gp ? opts.forms.away.last5.margin : seasonMarginA;
  const formH10 = opts.forms?.home.last10.gp ? opts.forms.home.last10.margin : formH5;
  const formA10 = opts.forms?.away.last10.gp ? opts.forms.away.last10.margin : formA5;
  const formHome = clamp((formH5 - seasonMarginH) * 0.2 + (formH5 - formH10) * 0.1, -1.6, 1.6);
  const formAway = clamp((formA5 - seasonMarginA) * 0.2 + (formA5 - formA10) * 0.1, -1.6, 1.6);

  const splitHome = opts.forms?.home.home.gp ? opts.forms.home.home.margin : seasonMarginH;
  const splitAway = opts.forms?.away.away.gp ? opts.forms.away.away.margin : seasonMarginA;
  const homeAwayHome = clamp((splitHome - seasonMarginH) * 0.08, -0.8, 0.8);
  const homeAwayAway = clamp((splitAway - seasonMarginA) * 0.08, -0.8, 0.8);

  const restImpact = (days: number | null | undefined) => {
    if (typeof days !== "number" || !Number.isFinite(days)) return 0;
    if (days <= 1) return -0.8;
    if (days === 2) return -0.2;
    return 0.1;
  };
  const restHome = restImpact(opts.forms?.home.restDays);
  const restAway = restImpact(opts.forms?.away.restDays);
  const newsHome = clamp(opts.news?.home ?? 0, -0.6, 0.6);
  const newsAway = clamp(opts.news?.away ?? 0, -0.6, 0.6);

  const adjustments: ProjectionAdjustment[] = [];
  if (formHome || formAway) {
    adjustments.push({
      key: "form",
      label: "Forma (ultime 5 vs stagione)",
      home: formHome,
      away: formAway,
      note: "Peso 20% sul margine recente, più 10% sul trend tra ultime 5 e ultime 10.",
    });
  }
  if (homeAwayHome || homeAwayAway) {
    adjustments.push({
      key: "homeAway",
      label: "Split casa/trasferta",
      home: homeAwayHome,
      away: homeAwayAway,
      note: "Differenza tra margine nel ruolo della partita e margine stagionale.",
    });
  }
  if (restHome || restAway) {
    adjustments.push({
      key: "rest",
      label: "Riposo",
      home: restHome,
      away: restAway,
      note: "Back-to-back penalizzato; almeno 3 giorni di riposo danno un piccolo bonus.",
    });
  }
  if (newsHome || newsAway) {
    adjustments.push({
      key: "news",
      label: "Notizie e voci EuroLeague",
      home: newsHome,
      away: newsAway,
      note: "Segnale testuale conservativo, massimo ±0,6 punti. Non è una notizia verificata.",
    });
  }

  const homeEff = (offH + defA) / 2;
  const awayEff = (offA + defH) / 2;
  const rawHome =
    (homeEff * possessions) / 100 +
    HOME_COURT / 2 -
    injHome.adj * 0.5 +
    formHome +
    homeAwayHome +
    restHome +
    newsHome;
  const rawAway =
    (awayEff * possessions) / 100 -
    HOME_COURT / 2 -
    injAway.adj * 0.5 +
    formAway +
    homeAwayAway +
    restAway +
    newsAway;
  const rawMargin = rawHome - rawAway;
  const rawTotal = rawHome + rawAway;

  const anchorWeight = clamp(opts.anchorWeight ?? 0.35, 0, 1);
  let margin = rawMargin;
  let total = rawTotal;
  let calibrated = false;

  if (typeof opts.market?.homeSpread === "number" && Number.isFinite(opts.market.homeSpread)) {
    const marketMargin = -opts.market.homeSpread;
    margin = marketMargin + (rawMargin - marketMargin) * anchorWeight;
    calibrated = true;
  }
  if (typeof opts.market?.total === "number" && Number.isFinite(opts.market.total)) {
    total = opts.market.total + (rawTotal - opts.market.total) * anchorWeight;
    calibrated = true;
  }

  const homePts = (total + margin) / 2;
  const awayPts = (total - margin) / 2;
  const modelHomeProb = normalCdf(rawMargin / SIGMA_MARGIN);
  const calibratedHomeProb = normalCdf(margin / SIGMA_MARGIN);
  const blended =
    typeof opts.espnHomeProb === "number"
      ? 0.8 * calibratedHomeProb + 0.2 * opts.espnHomeProb
      : calibratedHomeProb;
  const finalProb = clamp(blended, 0.03, 0.97);

  return {
    pace: round(possessions, 1),
    possessions: round(possessions, 1),
    homePts: round(homePts, 1),
    awayPts: round(awayPts, 1),
    margin: round(margin, 1),
    total: round(total, 1),
    rawHomePts: round(rawHome, 1),
    rawAwayPts: round(rawAway, 1),
    rawMargin: round(rawMargin, 1),
    rawTotal: round(rawTotal, 1),
    modelHomeProb,
    calibratedHomeProb,
    espnHomeProb: opts.espnHomeProb,
    homeProb: finalProb,
    awayProb: 1 - finalProb,
    sigma: SIGMA_MARGIN,
    calibrated,
    anchorWeight,
    injuryHome: injHome,
    injuryAway: injAway,
    adjustments,
  };
}

/* ------------------------------------------------------------ math bits --- */

export function erf(x: number): number {
  // Abramowitz & Stegun 7.1.26
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-ax * ax);
  return sign * y;
}

export function normalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

export function readEspnPredictor(summary: Json | null, homeId: string): number | undefined {
  const home = summary?.predictor?.homeTeam;
  const away = summary?.predictor?.awayTeam;
  if (!home && !away) return undefined;
  const parse = (v: unknown) => {
    const n = Number(String(v ?? "").replace("%", ""));
    return Number.isFinite(n) ? n / 100 : undefined;
  };
  const raw = String(home?.id) === homeId ? parse(home?.gameProjection) : parse(away?.gameProjection);
  if (typeof raw !== "number") return undefined;
  return clamp(raw, 0.02, 0.98);
}

export const SEASON_LABEL = "2026-27";
