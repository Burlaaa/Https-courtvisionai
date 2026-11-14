import { gameFromSummary, getGameSummary, getScoreboard, ymd, type Game, type Json } from "./euroleague";
import { boxPlayers } from "./analytics";
import { buildHighlights, type Highlight } from "./highlights";

export interface NightSlate {
  games: Game[];
  date: string;
  label: string;
}

export interface NightMomentumPoint {
  t: number;
  margin: number;
  /** Rolling point differential in the last window (true momentum). */
  value: number;
}

export interface NightRun {
  teamId: string;
  teamAbbr: string;
  points: number;
  startT: number;
  endT: number;
  startClock: string;
  endClock: string;
  startPeriod: number;
  period: number;
}

export interface NightVideo {
  id: string;
  headline: string;
  description?: string;
  duration?: number;
  thumbnail?: string;
  mp4?: string;
}

export interface NightPlayerLine {
  id: string;
  name: string;
  headshot?: string;
  points: number;
  rebounds: number;
  assists: number;
}

export interface NightPlay {
  id: string;
  period: number;
  clock: string;
  text: string;
  homeScore: number;
  awayScore: number;
  teamAbbr: string;
  scoring: boolean;
}

export interface NightPeriod {
  period: number;
  plays: NightPlay[];
}

export interface NightStatRow {
  label: string;
  home: string;
  away: string;
  better: "home" | "away" | null;
}

export interface NightMomentumMeta {
  maxHome: number;
  maxAway: number;
  leadChanges: number;
  peakHome: number;
  peakAway: number;
  windowSeconds: number;
  run: { teamAbbr: string; points: number } | null;
  runs: NightRun[];
  totalSeconds: number;
}

export interface NightDetail {
  game: Game;
  quarters: { home: number[]; away: number[] };
  momentum: NightMomentumPoint[];
  momentumMeta: NightMomentumMeta;
  statRows: NightStatRow[];
  topPlayers: { home: NightPlayerLine[]; away: NightPlayerLine[] };
  periods: NightPeriod[];
  highlights: Highlight[];
  videos: NightVideo[];
  venue?: string;
  attendance?: number;
}

const LOOKBACK = 5;

function num(v: unknown): number | undefined {
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function labelFor(date: string): string {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(4, 6));
  const d = Number(date.slice(6, 8));
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

/**
 * The latest night that actually produced finals. EuroLeague schedules have empty
 * days (and the current US slate may still be pre-game), so we walk back a
 * few days instead of assuming "yesterday".
 */
export async function getNightSlate(): Promise<NightSlate> {
  const now = new Date();
  for (let off = 0; off < LOOKBACK; off += 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - off);
    const date = ymd(d);
    const games = await getScoreboard(date);
    const finals = games
      .filter((g) => g.status.completed && g.home.id && g.away.id)
      .sort((a, b) => +new Date(a.date) - +new Date(b.date));
    if (finals.length) {
      return { games: finals, date, label: labelFor(date) };
    }
  }
  const date = ymd(now);
  return { games: [], date, label: labelFor(date) };
}

function secondsOf(play: Json): number {
  const period = Number(play?.period?.number ?? 1);
  // EuroLeague uses "M:SS" above one minute but a bare "29.6" under a minute.
  const raw = String(play?.clock?.displayValue ?? "0:00").trim();
  const parts = raw.split(":");
  const remaining =
    parts.length === 1
      ? Number(parts[0]) || 0
      : (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
  const length = period <= 4 ? 720 : 300;
  const before = period <= 4 ? (period - 1) * 720 : 4 * 720 + (period - 5) * 300;
  return Math.max(0, before + Math.max(0, length - remaining));
}

function statMap(summary: Json, teamId: string): Map<string, Json> {
  const team = (summary?.boxscore?.teams ?? []).find((t: Json) => String(t?.team?.id) === teamId);
  const map = new Map<string, Json>();
  for (const s of team?.statistics ?? []) map.set(String(s?.name), s);
  return map;
}

function quartersOf(summary: Json, teamId: string): number[] {
  const comp = summary?.header?.competitions?.[0];
  const c = (comp?.competitors ?? []).find((x: Json) => String(x?.team?.id) === teamId);
  return (c?.linescores ?? []).map((l: Json) => Number(l?.displayValue ?? l?.value ?? 0) || 0);
}

function statRow(
  label: string,
  home: { text: string; num?: number },
  away: { text: string; num?: number },
  lowerBetter = false,
): NightStatRow {
  let better: "home" | "away" | null = null;
  if (typeof home.num === "number" && typeof away.num === "number" && home.num !== away.num) {
    better = lowerBetter ? (home.num < away.num ? "home" : "away") : (home.num > away.num ? "home" : "away");
  }
  return { label, home: home.text, away: away.text, better };
}

export async function getNightDetail(eventId: string): Promise<NightDetail | null> {
  const summary = await getGameSummary(eventId, 180);
  if (!summary) return null;
  const game = gameFromSummary(summary, eventId);
  if (!game) return null;

  const comp = summary?.header?.competitions?.[0];
  const competitors: Json[] = comp?.competitors ?? [];
  const abbrById = new Map<string, string>();
  for (const c of competitors) abbrById.set(String(c?.team?.id ?? ""), String(c?.team?.abbreviation ?? ""));

  const hStats = statMap(summary, game.home.id);
  const aStats = statMap(summary, game.away.id);
  const count = (map: Map<string, Json>, key: string) => ({
    text: map.get(key)?.displayValue ? String(map.get(key)?.displayValue) : "—",
    num: num(map.get(key)?.value),
  });
  const shooting = (map: Map<string, Json>, line: string, pct: string) => {
    const made = map.get(line)?.displayValue ? String(map.get(line)?.displayValue) : "";
    const percent = map.get(pct)?.displayValue ? String(map.get(pct)?.displayValue) : "";
    if (!made && !percent) return { text: "—", num: undefined };
    return { text: `${made || "—"}${percent ? ` · ${percent}%` : ""}`, num: num(map.get(pct)?.value) };
  };

  const statRows: NightStatRow[] = [
    statRow("Punti", { text: String(game.home.score), num: game.home.score }, { text: String(game.away.score), num: game.away.score }),
    statRow("Tiri dal campo", shooting(hStats, "fieldGoalsMade-fieldGoalsAttempted", "fieldGoalPct"), shooting(aStats, "fieldGoalsMade-fieldGoalsAttempted", "fieldGoalPct")),
    statRow("Da 3", shooting(hStats, "threePointFieldGoalsMade-threePointFieldGoalsAttempted", "threePointFieldGoalPct"), shooting(aStats, "threePointFieldGoalsMade-threePointFieldGoalsAttempted", "threePointFieldGoalPct")),
    statRow("Liberi", shooting(hStats, "freeThrowsMade-freeThrowsAttempted", "freeThrowPct"), shooting(aStats, "freeThrowsMade-freeThrowsAttempted", "freeThrowPct")),
    statRow("Rimbalzi", count(hStats, "totalRebounds"), count(aStats, "totalRebounds")),
    statRow("Assist", count(hStats, "assists"), count(aStats, "assists")),
    statRow("Palle perse", count(hStats, "totalTurnovers"), count(aStats, "totalTurnovers"), true),
    statRow("Rubate", count(hStats, "steals"), count(aStats, "steals")),
    statRow("Stoppate", count(hStats, "blocks"), count(aStats, "blocks")),
    statRow("Punti in area", count(hStats, "pointsInPaint"), count(aStats, "pointsInPaint")),
    statRow("Contropiede", count(hStats, "fastBreakPoints"), count(aStats, "fastBreakPoints")),
    statRow("Maggior vantaggio", count(hStats, "largestLead"), count(aStats, "largestLead")),
  ];

  const ordered: Json[] = [...(summary?.plays ?? [])].sort(
    (a, b) => (num(a?.sequenceNumber) ?? 0) - (num(b?.sequenceNumber) ?? 0),
  );

  const allPlays: NightPlay[] = [];
  ordered.forEach((p, index) => {
    const text = String(p?.text ?? "").trim();
    if (!text) return;
    const teamId = String(p?.team?.id ?? "");
    allPlays.push({
      id: String(p?.id ?? `${index}`),
      period: Number(p?.period?.number ?? 0),
      clock: String(p?.clock?.displayValue ?? ""),
      text,
      homeScore: num(p?.homeScore) ?? 0,
      awayScore: num(p?.awayScore) ?? 0,
      teamAbbr: abbrById.get(teamId) ?? "",
      scoring: Boolean(p?.scoringPlay),
    });
  });

  const byPeriod = new Map<number, NightPlay[]>();
  for (const p of allPlays) {
    const arr = byPeriod.get(p.period) ?? [];
    arr.push(p);
    byPeriod.set(p.period, arr);
  }
  const periods: NightPeriod[] = [...byPeriod.entries()]
    .filter(([period]) => period > 0)
    .sort((a, b) => a[0] - b[0])
    .map(([period, plays]) => ({ period, plays }));

  const scoringPlays = ordered.filter((p) => p?.scoringPlay);
  const clockLabel = (value: string) => {
    const v = value.trim();
    if (!v) return "—";
    return v.includes(":") ? v : `0:${v.padStart(4, "0")}`;
  };
  const events = scoringPlays
    .map((p) => {
      const t = secondsOf(p);
      return {
        t,
        teamId: String(p?.team?.id ?? ""),
        points: num(p?.scoreValue) ?? 0,
        margin: (num(p?.homeScore) ?? 0) - (num(p?.awayScore) ?? 0),
        period: Number(p?.period?.number ?? 0),
        clock: clockLabel(String(p?.clock?.displayValue ?? "")),
      };
    })
    .sort((a, b) => a.t - b.t);

  // Momentum = net points in a rolling 3-minute window, not the cumulative
  // lead. It answers "who is on a run right now" instead of "who is ahead".
  const WINDOW = 180;
  const momentum: NightMomentumPoint[] = [{ t: 0, margin: 0, value: 0 }];
  let from = 0;
  let homeSum = 0;
  let awaySum = 0;
  for (let i = 0; i < events.length; i += 1) {
    const e = events[i];
    if (e.teamId === game.home.id) homeSum += e.points;
    else if (e.teamId === game.away.id) awaySum += e.points;

    while (from < i && events[from].t < e.t - WINDOW) {
      const old = events[from];
      if (old.teamId === game.home.id) homeSum -= old.points;
      else if (old.teamId === game.away.id) awaySum -= old.points;
      from += 1;
    }

    const value = homeSum - awaySum;
    const last = momentum[momentum.length - 1];
    if (last && last.t === e.t) momentum[momentum.length - 1] = { t: e.t, margin: e.margin, value };
    else momentum.push({ t: e.t, margin: e.margin, value });
  }

  const totalSeconds = Math.max(2880, events[events.length - 1]?.t ?? 0);
  const lastPoint = momentum[momentum.length - 1];
  momentum.push({ t: totalSeconds, margin: game.home.score - game.away.score, value: lastPoint?.value ?? 0 });

  let maxHome = 0;
  let maxAway = 0;
  let leadChanges = 0;
  let prevSign = 0;
  for (const p of momentum) {
    if (p.margin > maxHome) maxHome = p.margin;
    if (p.margin < maxAway) maxAway = p.margin;
    const sign = Math.sign(p.margin);
    if (sign !== 0) {
      if (prevSign !== 0 && sign !== prevSign) leadChanges += 1;
      prevSign = sign;
    }
  }

  let peakHome = 0;
  let peakAway = 0;
  for (const p of momentum) {
    if (p.value > peakHome) peakHome = p.value;
    if (p.value < peakAway) peakAway = p.value;
  }

  const runs: NightRun[] = [];
  let runTeam = "";
  let runPoints = 0;
  let runStart = events[0] ?? null;
  let runEnd = events[0] ?? null;
  for (const e of events) {
    if (e.teamId !== runTeam) {
      if (runStart && runEnd && runTeam && runPoints >= 5) {
        runs.push({
          teamId: runTeam,
          teamAbbr: abbrById.get(runTeam) ?? "",
          points: runPoints,
          startT: runStart.t,
          endT: runEnd.t,
          startClock: runStart.clock,
          endClock: runEnd.clock,
          startPeriod: runStart.period,
          period: runEnd.period,
        });
      }
      runTeam = e.teamId;
      runPoints = e.points;
      runStart = e;
      runEnd = e;
    } else {
      runPoints += e.points;
      runEnd = e;
    }
  }
  if (runStart && runEnd && runTeam && runPoints >= 5) {
    runs.push({
      teamId: runTeam,
      teamAbbr: abbrById.get(runTeam) ?? "",
      points: runPoints,
      startT: runStart.t,
      endT: runEnd.t,
      startClock: runStart.clock,
      endClock: runEnd.clock,
      startPeriod: runStart.period,
      period: runEnd.period,
    });
  }
  const topRuns = runs.sort((a, b) => b.points - a.points).slice(0, 3);
  const run = topRuns[0] ? { teamAbbr: topRuns[0].teamAbbr, points: topRuns[0].points } : null;

  const topPlayers = (teamId: string): NightPlayerLine[] =>
    boxPlayers(summary, teamId)
      .sort((a, b) => b.points - a.points || b.minutes - a.minutes)
      .slice(0, 4)
      .map((p) => ({
        id: p.id,
        name: p.name,
        headshot: p.headshot,
        points: p.points,
        rebounds: p.rebounds,
        assists: p.assists,
      }));

  const videos: NightVideo[] = ((summary?.videos ?? []) as Json[])
    .map((v: Json): NightVideo => {
      const links = v?.links ?? {};
      const raw = links?.source?.HD?.href ?? links?.source?.href ?? links?.mobile?.source?.href;
      const mp4 = typeof raw === "string" && /\.mp4(\?|$)/i.test(raw) ? raw : undefined;
      return {
        id: String(v?.id ?? v?.headline ?? ""),
        headline: String(v?.headline ?? "Highlights"),
        description: v?.description ? String(v.description) : undefined,
        duration: num(v?.duration),
        thumbnail: typeof v?.thumbnail === "string" ? v.thumbnail : undefined,
        mp4,
      };
    })
    .filter((v) => Boolean(v.mp4));

  return {
    game,
    quarters: { home: quartersOf(summary, game.home.id), away: quartersOf(summary, game.away.id) },
    momentum,
    momentumMeta: {
      maxHome,
      maxAway,
      leadChanges,
      peakHome,
      peakAway,
      windowSeconds: WINDOW,
      run,
      runs: topRuns,
      totalSeconds,
    },
    statRows,
    topPlayers: { home: topPlayers(game.home.id), away: topPlayers(game.away.id) },
    periods,
    highlights: buildHighlights(summary, { limit: 16 }),
    videos,
    venue: comp?.venue?.fullName ?? game.venue,
    attendance: num(comp?.attendance),
  };
}
