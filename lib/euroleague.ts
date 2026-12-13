/**
 * EuroLeague data layer.
 *
 * Sostituisce il feed EuroLeague con le API pubbliche ufficiali di EuroLeague
 * Basketball (api-live.euroleague.net v2/v3 e live.euroleague.net) e con il
 * feed RSS di Eurohoops per le notizie.
 *
 * Le funzioni esportate mantengono la stessa forma usata dal resto dell'app
 * (Game, TeamRef, TeamSeason, Summary compatibile), così i motori di calcolo
 * restano invariati. Ogni fetch è difensivo: una fonte che cade degrada la UI,
 * non rompe la pagina.
 */

const HOST = "https://api-live.euroleague.net";
const LIVE = "https://live.euroleague.net/api";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Json = any;

export interface TeamRef {
  id: string;
  name: string;
  shortName: string;
  abbr: string;
  logo: string;
  color?: string;
}

export interface Competitor extends TeamRef {
  score: number;
  winner: boolean;
  records: { overall?: string; home?: string; away?: string; streak?: string };
}

/** EuroLeague non espone quote di mercato: il type resta per compatibilità. */
export interface Market {
  provider: string;
  details?: string;
  spread?: number;
  total?: number;
  overOdds?: number;
  underOdds?: number;
  homeML?: number;
  awayML?: number;
  homeSpreadOdds?: number;
  awaySpreadOdds?: number;
  homeFav?: boolean;
  openTotal?: number;
  openSpread?: number;
}

export interface Game {
  id: string;
  date: string;
  name: string;
  shortName: string;
  status: {
    state: "pre" | "in" | "post";
    completed: boolean;
    detail: string;
    short: string;
    clock?: string;
    period?: number;
    displayClock?: string;
  };
  home: Competitor;
  away: Competitor;
  venue?: string;
  city?: string;
  broadcast?: string;
  odds?: Market;
  link?: string;
  tickets?: string;
  round?: number;
}

export interface TeamSeason {
  teamId: string;
  wins: number;
  losses: number;
  winPct: number;
  pf: number;
  pa: number;
  diff: number;
  streak: string;
  seed?: number;
  home?: string;
  away?: string;
  last10?: string;
  gp: number;
}

export interface Injury {
  athleteId: string;
  name: string;
  headshot?: string;
  position?: string;
  status: string;
  date?: string;
  comment?: string;
  teamId: string;
  teamName: string;
  teamAbbr: string;
  teamLogo?: string;
}

export interface NewsItem {
  id: string;
  headline: string;
  description: string;
  published: string;
  image?: string;
  link?: string;
  byline?: string;
}

export interface ContractYear {
  season: number;
  salary: number;
  yearsRemaining: number;
  optionType: number;
  active: boolean;
  tradeKicker: number;
  teamId?: string;
}

export interface PlayerContract {
  athleteId: string;
  years: ContractYear[];
  totalRemaining: number;
  current?: ContractYear;
}

export interface TeamResult {
  gameId: string;
  date: string;
  opponent: TeamRef;
  isHome: boolean;
  teamScore: number;
  oppScore: number;
  won: boolean;
}

export interface RosterPlayer {
  id: string;
  name: string;
  shortName: string;
  jersey?: string;
  position?: string;
  headshot?: string;
  age?: number;
  experience?: number;
  salary?: number;
  yearsRemaining?: number;
  optionType?: number;
  tradeKicker?: number;
  injuryStatus?: string;
}

/* ---------------------------------------------------------- season/date --- */

const now = () => new Date();

/**
 * Il calendario della lega è quello di Roma: il server (Vercel in UTC, container
 * in altri fusi) non deve decidere che giorno è, altrimenti la dashboard mostra
 * lo slate di ieri.
 */
export const LEAGUE_TZ = "Europe/Rome";

/** Giorno di lega in formato ISO, indipendente dal fuso del server. */
function leagueDate(at: Date = now()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: LEAGUE_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "01";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

/** Giorno di lega con offset in giorni, formato YYYYMMDD usato dalle API. */
export function leagueYmd(offset = 0): string {
  const [y, m, d] = leagueDate().split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1, d + offset));
  return `${at.getUTCFullYear()}${String(at.getUTCMonth() + 1).padStart(2, "0")}${String(at.getUTCDate()).padStart(2, "0")}`;
}

/** La stagione EuroLeague parte a inizio ottobre: il codice è l'anno di inizio. */
export function seasonCode(at: Date = now()): string {
  const [year, month] = leagueDate(at).split("-").map(Number);
  return `E${month >= 7 ? year : year - 1}`;
}

export const SEASON_CODE = seasonCode();
export const SEASON_LABEL = `${SEASON_CODE.slice(1)}-${String(Number(SEASON_CODE.slice(1)) + 1).slice(2)}`;

export function ymd(d: Date): string {
  return leagueDate(d).replaceAll("-", "");
}

function isoDay(d: Date = now()): string {
  return leagueDate(d);
}

/* ---------------------------------------------------------------- fetch --- */

const memo = new Map<string, Promise<Json>>();

async function getJson(url: string, revalidate = 300, attempts = 2): Promise<Json | null> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
          Accept: "application/json",
        },
        next: { revalidate },
        signal: AbortSignal.timeout(16000),
      });
      if (res.ok) return (await res.json()) as Json;
      if (res.status !== 429 && res.status < 500) return null;
    } catch {
      // retry once on network errors/timeouts
    }
    if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return null;
}

async function getText(url: string, revalidate = 300): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0", Accept: "application/rss+xml, application/xml, text/xml" },
      next: { revalidate },
      signal: AbortSignal.timeout(14000),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

/** De-duplica richieste identiche nella stessa passata di render. */
function once(key: string, url: string, revalidate = 300): Promise<Json | null> {
  if (!memo.has(key)) {
    const p = getJson(url, revalidate).finally(() => {
      setTimeout(() => memo.delete(key), 1500);
    });
    memo.set(key, p as Promise<Json>);
  }
  return memo.get(key) as Promise<Json | null>;
}

function num(v: unknown, fallback = 0): number {
  const n = typeof v === "string" ? Number(v.replace("%", "")) : (v as number);
  return typeof n === "number" && Number.isFinite(n) ? n : fallback;
}

function nameOf(raw?: string | null): string {
  const value = String(raw ?? "").trim();
  if (!value) return "—";
  if (!value.includes(",")) return titleCase(value);
  const [surname, rest] = value.split(",");
  return titleCase(`${rest.trim()} ${surname.trim()}`);
}

function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

/* ----------------------------------------------------------------- clubs --- */

interface Club {
  code: string;
  name: string;
  abbreviatedName?: string;
  editorialName?: string;
  tvCode?: string;
  crest?: string;
  country?: string;
  city?: string;
  venueCode?: string;
}

function clubFromRaw(raw: Json): Club {
  const source = raw?.club ?? raw ?? {};
  return {
    code: String(source.code ?? ""),
    name: source.name ?? "—",
    abbreviatedName: source.abbreviatedName,
    editorialName: source.editorialName,
    tvCode: source.tvCode,
    crest: source.images?.crest,
    country: source.country?.name,
    city: source.city,
    venueCode: source.venueCode,
  };
}

function clubRef(club: Club): TeamRef {
  return {
    id: club.code,
    name: club.name,
    shortName: club.abbreviatedName || club.editorialName || club.name,
    abbr: (club.code || club.tvCode || "").slice(0, 4),
    logo: club.crest ?? "",
  };
}

let clubsCache: { at: number; clubs: Club[] } | null = null;

async function getClubs(): Promise<Club[]> {
  if (clubsCache && Date.now() - clubsCache.at < 60 * 60_000) return clubsCache.clubs;
  const data = await once(`clubs:${SEASON_CODE}`, `${HOST}/v2/competitions/E/seasons/${SEASON_CODE}/clubs`, 21600);
  const list: Json[] = data?.data ?? [];
  const clubs = list.map(clubFromRaw).filter((c) => c.code);
  if (clubs.length) clubsCache = { at: Date.now(), clubs };
  return clubs;
}

export async function getTeams(): Promise<TeamRef[]> {
  const clubs = await getClubs();
  return clubs.map(clubRef).sort((a, b) => a.name.localeCompare(b.name));
}

/* ---------------------------------------------------------------- games --- */

interface ClubRecord {
  w: number;
  l: number;
  homeW: number;
  homeL: number;
  awayW: number;
  awayL: number;
  results: ("V" | "P")[];
}

function recordsFromGames(games: Json[]): Map<string, ClubRecord> {
  const map = new Map<string, ClubRecord>();
  const ensure = (code: string) => {
    if (!map.has(code)) {
      map.set(code, { w: 0, l: 0, homeW: 0, homeL: 0, awayW: 0, awayL: 0, results: [] });
    }
    return map.get(code)!;
  };
  const sorted = [...games].filter((g) => g?.played).sort((a, b) => +new Date(a.date) - +new Date(b.date));
  for (const g of sorted) {
    const home = String(g?.local?.club?.code ?? "");
    const away = String(g?.road?.club?.code ?? "");
    if (!home || !away) continue;
    const hs = num(g?.local?.score);
    const as = num(g?.road?.score);
    const homeWon = hs > as;
    const h = ensure(home);
    const a = ensure(away);
    h.w += homeWon ? 1 : 0;
    h.l += homeWon ? 0 : 1;
    h.homeW += homeWon ? 1 : 0;
    h.homeL += homeWon ? 0 : 1;
    h.results.push(homeWon ? "V" : "P");
    a.w += homeWon ? 0 : 1;
    a.l += homeWon ? 1 : 0;
    a.awayW += homeWon ? 0 : 1;
    a.awayL += homeWon ? 1 : 0;
    a.results.push(homeWon ? "P" : "V");
  }
  return map;
}

function streakOf(results: ("V" | "P")[]): string {
  if (!results.length) return "—";
  const last = results[results.length - 1];
  let run = 0;
  for (let i = results.length - 1; i >= 0 && results[i] === last; i -= 1) run += 1;
  return `${last}${run}`;
}

function recordText(w: number, l: number) {
  return `${w}-${l}`;
}

function normalizeGame(raw: Json, records: Map<string, ClubRecord>): Game {
  const homeClub = clubFromRaw(raw?.local ?? {});
  const awayClub = clubFromRaw(raw?.road ?? {});
  const hs = num(raw?.local?.score);
  const as = num(raw?.road?.score);
  const played = Boolean(raw?.played);
  const start = new Date(raw?.utcDate ?? raw?.date ?? Date.now());
  const elapsed = (Date.now() - start.getTime()) / 3_600_000;
  const live = !played && elapsed > 0 && elapsed < 3;
  const homeRec = records.get(homeClub.code);
  const awayRec = records.get(awayClub.code);
  const record = (rec?: ClubRecord, side?: "home" | "away") => ({
    overall: rec ? recordText(rec.w, rec.l) : undefined,
    home: rec && side === "home" ? recordText(rec.homeW, rec.homeL) : undefined,
    away: rec && side === "away" ? recordText(rec.awayW, rec.awayL) : undefined,
    streak: rec ? streakOf(rec.results) : undefined,
  });

  return {
    id: String(raw?.gameCode ?? ""),
    date: raw?.utcDate ?? raw?.date ?? "",
    name: `${awayClub.name} vs ${homeClub.name}`,
    shortName: `${awayClub.tvCode ?? awayClub.code} @ ${homeClub.tvCode ?? homeClub.code}`,
    status: {
      state: played ? "post" : live ? "in" : "pre",
      completed: played,
      detail: played ? "Finale" : live ? "In corso" : start.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }),
      short: played ? "Finale" : live ? "Live" : "Pre",
      displayClock: live ? "" : undefined,
      period: undefined,
    },
    home: { ...clubRef(homeClub), score: hs, winner: played && hs > as, records: record(homeRec, "home") },
    away: { ...clubRef(awayClub), score: as, winner: played && as > hs, records: record(awayRec, "away") },
    venue: raw?.venue?.name,
    city: raw?.venue?.address,
    broadcast: undefined,
    odds: undefined,
    link: undefined,
    round: num(raw?.round),
  };
}

async function rawSeasonGames(): Promise<Json[]> {
  const data = await once(`games:${SEASON_CODE}`, `${HOST}/v2/competitions/E/seasons/${SEASON_CODE}/games`, 60);
  return (data?.data ?? []) as Json[];
}

async function normalizedSeason(): Promise<{ games: Game[]; raw: Json[] }> {
  const raw = await rawSeasonGames();
  const records = recordsFromGames(raw);
  return { games: raw.map((g) => normalizeGame(g, records)), raw };
}

/**
 * Normalising the full season is expensive (380 games, each with clubs and
 * records). It used to run on every request and included an O(n^2) lookup,
 * which made every slate build take ~700ms. Normalise once, then filter by day.
 */
let seasonGamesMemo: { at: number; games: Game[]; dates: Map<string, string> } | null = null;

async function normalizedGames(): Promise<{ games: Game[]; dates: Map<string, string> }> {
  if (seasonGamesMemo && Date.now() - seasonGamesMemo.at < 5 * 60_000) return seasonGamesMemo;
  const { raw } = await normalizedSeason();
  const records = recordsFromGames(raw);
  const games = raw.map((g) => normalizeGame(g, records));
  const dates = new Map<string, string>();
  for (const r of raw) dates.set(String(r.gameCode), String(r.localDate ?? ""));
  seasonGamesMemo = { at: Date.now(), games, dates };
  return seasonGamesMemo;
}

export async function getScoreboard(date?: string): Promise<Game[]> {
  const { games, dates } = await normalizedGames();
  const day = date ? `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}` : isoDay(now());
  return games
    .filter((g) => (dates.get(g.id) ?? "").startsWith(day))
    .sort((a, b) => +new Date(a.date) - +new Date(b.date));
}

export interface Slate {
  games: Game[];
  date: string;
  label: string;
  /** Giorno di lega di oggi, anche quando non ci sono partite. */
  todayDate: string;
  todayGames: number;
  isToday: boolean;
}

/** Primo slate con partite: oggi, poi i giorni a venire, ieri solo come ultima risorsa. */
export async function getSlate(): Promise<Slate> {
  const todayDate = leagueYmd(0);
  let todayGames = 0;
  for (const offset of [0, 1, 2, 3, -1]) {
    const date = leagueYmd(offset);
    const games = await getScoreboard(date);
    if (offset === 0) todayGames = games.length;
    if (games.length) {
      const firstTip = games[0]?.date ? +new Date(games[0].date) : NaN;
      const hoursAway = Number.isFinite(firstTip) ? (firstTip - Date.now()) / 3_600_000 : 99;
      const base =
        offset === 0
          ? "Oggi"
          : offset === -1
            ? "Ieri"
            : offset === 1
              ? hoursAway <= 18
                ? "Stanotte"
                : "Domani"
              : `Tra ${offset} giorni`;
      const y = Number(date.slice(0, 4));
      const m = Number(date.slice(4, 6));
      const d = Number(date.slice(6, 8));
      const dayLabel = new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("it-IT", {
        day: "2-digit",
        month: "short",
        timeZone: "Europe/Rome",
      });
      return { games, date, label: `${base} · ${dayLabel}`, todayDate, todayGames, isToday: offset === 0 };
    }
  }
  return { games: [], date: todayDate, label: "Oggi", todayDate, todayGames, isToday: true };
}

export async function getTeamSchedule(teamId: string): Promise<Game[]> {
  const { games } = await normalizedSeason();
  return games
    .filter((g) => g.home.id === teamId || g.away.id === teamId)
    .sort((a, b) => +new Date(b.date) - +new Date(a.date));
}

export function parseResults(events: Json[], teamId: string, limit = 8): TeamResult[] {
  const out: TeamResult[] = [];
  for (const game of (events ?? []) as Game[]) {
    if (!game?.status?.completed) continue;
    const isHome = game.home.id === teamId;
    const me = isHome ? game.home : game.away;
    const opp = isHome ? game.away : game.home;
    if (!me?.id || !opp?.id) continue;
    out.push({
      gameId: game.id,
      date: game.date,
      opponent: { id: opp.id, name: opp.name, shortName: opp.shortName, abbr: opp.abbr, logo: opp.logo },
      isHome,
      teamScore: me.score,
      oppScore: opp.score,
      won: me.score > opp.score,
    });
  }
  return out.sort((a, b) => +new Date(b.date) - +new Date(a.date)).slice(0, limit);
}

export async function getLastGameId(teamId: string, before?: string): Promise<string | null> {
  const events = await getTeamSchedule(teamId);
  const cutoff = before ? +new Date(before) : Date.now();
  const done = events
    .filter((g) => g.status.completed)
    .filter((g) => +new Date(g.date) < cutoff)
    .sort((a, b) => +new Date(b.date) - +new Date(a.date));
  return done[0]?.id ?? null;
}

/* -------------------------------------------------------------- standings --- */

export async function getStandings(): Promise<Record<string, TeamSeason>> {
  const { games } = await normalizedSeason();
  const records = recordsFromGames(await rawSeasonGames());
  const out: Record<string, TeamSeason> = {};
  for (const [code, rec] of records) {
    const gp = rec.w + rec.l;
    const played = games.filter((g) => g.status.completed && (g.home.id === code || g.away.id === code));
    const pf = played.reduce((s, g) => s + (g.home.id === code ? g.home.score : g.away.score), 0);
    const pa = played.reduce((s, g) => s + (g.home.id === code ? g.away.score : g.home.score), 0);
    const last10 = rec.results.slice(-10);
    out[code] = {
      teamId: code,
      wins: rec.w,
      losses: rec.l,
      winPct: gp ? rec.w / gp : 0,
      pf: gp ? pf / gp : 0,
      pa: gp ? pa / gp : 0,
      diff: gp ? (pf - pa) / gp : 0,
      streak: streakOf(rec.results),
      home: recordText(rec.homeW, rec.homeL),
      away: recordText(rec.awayW, rec.awayL),
      last10: `${last10.filter((r) => r === "V").length}-${last10.filter((r) => r === "P").length}`,
      gp,
    };
  }
  const ranked = Object.values(out).sort((a, b) => b.wins - a.wins || b.diff - a.diff);
  ranked.forEach((row, i) => {
    out[row.teamId] = { ...row, seed: i + 1 };
  });
  return out;
}

/* ---------------------------------------------------------- team stats ----- */

interface TeamStatRow {
  code: string;
  name: string;
  logo: string;
  raw: Json;
}

let teamStatsCache: { at: number; rows: Record<string, TeamStatRow> } | null = null;

async function teamStatsMap(): Promise<Record<string, TeamStatRow>> {
  if (teamStatsCache && Date.now() - teamStatsCache.at < 5 * 60_000) return teamStatsCache.rows;
  const data = await once(
    `teamstats:${SEASON_CODE}`,
    `${HOST}/v3/competitions/E/statistics/teams/traditional?SeasonMode=Single&SeasonCode=${SEASON_CODE}&statisticMode=PerGame`,
    300,
  );
  const rows: Record<string, TeamStatRow> = {};
  for (const row of (data?.teams ?? []) as Json[]) {
    const code = String(row?.team?.code ?? "");
    if (!code) continue;
    rows[code] = { code, name: row.team.name, logo: row.team.imageUrl, raw: row };
  }
  if (Object.keys(rows).length) teamStatsCache = { at: Date.now(), rows };
  return rows;
}

function pctValue(v: unknown): number {
  return num(String(v ?? "").replace("%", ""));
}

export async function getTeamStats(teamId: string): Promise<Record<string, number>> {
  const rows = await teamStatsMap();
  const row = rows[teamId]?.raw;
  if (!row) return {};
  const fgm = num(row.twoPointersMade) + num(row.threePointersMade);
  const fga = num(row.twoPointersAttempted) + num(row.threePointersAttempted);
  return {
    gamesPlayed: num(row.gamesPlayed),
    avgPoints: num(row.pointsScored),
    avgFieldGoalsMade: fgm,
    avgFieldGoalsAttempted: fga,
    avgThreePointFieldGoalsMade: num(row.threePointersMade),
    avgThreePointFieldGoalsAttempted: num(row.threePointersAttempted),
    avgFreeThrowsMade: num(row.freeThrowsMade),
    avgFreeThrowsAttempted: num(row.freeThrowsAttempted),
    avgOffensiveRebounds: num(row.offensiveRebounds),
    avgDefensiveRebounds: num(row.defensiveRebounds),
    avgRebounds: num(row.totalRebounds),
    avgAssists: num(row.assists),
    avgSteals: num(row.steals),
    avgBlocks: num(row.blocks),
    avgTurnovers: num(row.turnovers),
    avgFouls: num(row.foulsCommited),
    fieldGoalPct: fga ? (fgm / fga) * 100 : 0,
    threePointPct: pctValue(row.threePointersPercentage),
    freeThrowPct: pctValue(row.freeThrowsPercentage),
    pir: num(row.pir),
  };
}

/* ---------------------------------------------------------- game detail ---- */

const PERIOD_KEYS: [string, number][] = [
  ["FirstQuarter", 1],
  ["SecondQuarter", 2],
  ["ThirdQuarter", 3],
  ["ForthQuarter", 4],
];

const TYPE_LABEL: Record<string, string> = {
  "2FGM": "Two Pointer",
  "2FGA": "Missed Two Pointer",
  "3FGM": "Three Pointer",
  "3FGA": "Missed Three Pointer",
  FTM: "Free Throw",
  FTA: "Missed Free Throw",
  AS: "Assist",
  TO: "Turnover",
  ST: "Steal",
  BS: "Block",
  D: "Defensive Rebound",
  O: "Offensive Rebound",
  RV: "Rebound",
  CM: "Missed Shot",
  IN: "Substitution In",
  OUT: "Substitution Out",
  BP: "Begin Period",
  EP: "End Period",
  EG: "End Game",
  TOUT: "Timeout",
  TOUT_TV: "TV Timeout",
  JB: "Jump Ball",
  F: "Foul",
  FV: "Foul",
  OF: "Offensive Foul",
  C: "Foul",
  AG: "Foul",
};

async function getGameStats(gameCode: string, revalidate = 120): Promise<Json | null> {
  return once(`box:${gameCode}`, `${HOST}/v2/competitions/E/seasons/${SEASON_CODE}/games/${gameCode}/stats`, revalidate);
}

async function getPlayByPlay(gameCode: string, revalidate = 3600): Promise<Json | null> {
  return once(`pbp:${gameCode}`, `${LIVE}/PlayByPlay?gamecode=${gameCode}&seasoncode=${SEASON_CODE}`, revalidate);
}

async function getPoints(gameCode: string, revalidate = 3600): Promise<Json | null> {
  return once(`points:${gameCode}`, `${LIVE}/Points?gamecode=${gameCode}&seasoncode=${SEASON_CODE}`, revalidate);
}

function boxScoreSide(side: Json) {
  const team = side?.team ?? {};
  const fgm = num(team.fieldGoalsMadeTotal);
  const fga = num(team.fieldGoalsAttemptedTotal);
  const tpm = num(team.fieldGoalsMade3);
  const tpa = num(team.fieldGoalsAttempted3);
  const ftm = num(team.freeThrowsMade);
  const fta = num(team.freeThrowsAttempted);
  const rows: { name: string; displayValue: string; value: number }[] = [];
  const add = (name: string, value: number, display?: string) =>
    rows.push({ name, displayValue: display ?? (Number.isInteger(value) ? String(value) : value.toFixed(1)), value });

  add("points", num(team.points));
  rows.push({
    name: "fieldGoalsMade-fieldGoalsAttempted",
    displayValue: `${fgm}-${fga}`,
    value: fga ? (fgm / fga) * 100 : 0,
  });
  add("fieldGoalPct", fga ? (fgm / fga) * 100 : 0, `${fga ? ((fgm / fga) * 100).toFixed(1) : "0"}`);
  rows.push({
    name: "threePointFieldGoalsMade-threePointFieldGoalsAttempted",
    displayValue: `${tpm}-${tpa}`,
    value: tpa ? (tpm / tpa) * 100 : 0,
  });
  add("threePointFieldGoalPct", tpa ? (tpm / tpa) * 100 : 0, `${tpa ? ((tpm / tpa) * 100).toFixed(1) : "0"}`);
  rows.push({
    name: "freeThrowsMade-freeThrowsAttempted",
    displayValue: `${ftm}-${fta}`,
    value: fta ? (ftm / fta) * 100 : 0,
  });
  add("freeThrowPct", fta ? (ftm / fta) * 100 : 0, `${fta ? ((ftm / fta) * 100).toFixed(1) : "0"}`);
  add("totalRebounds", num(team.totalRebounds));
  add("offensiveRebounds", num(team.offensiveRebounds));
  add("defensiveRebounds", num(team.defensiveRebounds));
  add("assists", num(team.assistances));
  add("totalTurnovers", num(team.turnovers));
  add("steals", num(team.steals));
  add("blocks", num(team.blocksFavour));
  add("fouls", num(team.foulsCommited));
  add("valuation", num(team.valuation));
  return rows;
}

const PLAYER_STAT_KEYS = ["minutes", "points", "rebounds", "assists", "steals", "blocks", "turnovers", "fouls", "plusMinus"];

function playerRow(player: Json) {
  const s = player?.stats ?? {};
  const minutes = num(s.timePlayed) / 60;
  return {
    athlete: {
      id: String(player?.player?.person?.code ?? ""),
      displayName: nameOf(player?.player?.person?.name),
      headshot: { href: player?.player?.images?.headshot ?? player?.player?.images?.action ?? "" },
    },
    starter: num(s.startFive) === 1,
    stats: [
      Math.round(minutes * 10) / 10,
      num(s.points),
      num(s.totalRebounds),
      num(s.assistances),
      num(s.steals),
      num(s.blocksFavour),
      num(s.turnovers),
      num(s.foulsCommited),
      num(s.plusMinus),
    ],
  };
}

function convertCoord(x: number, y: number): { x: number; y: number } {
  // Le coordinate ufficiali sono in centimetri: X laterale, Y dalla linea di fondo.
  // L'app lavora in piedi su una larghezza campo di 50 ft con canestro a x=25.
  return { x: 25 + (x / 100) * 3.28084, y: (y / 100) * 3.28084 };
}

interface ShotCoord {
  x: number;
  y: number;
  points: number;
  made: boolean;
  fastBreak: boolean;
}

function shotCoords(points: Json | null): Map<number, ShotCoord> {
  const map = new Map<number, ShotCoord>();
  for (const row of (points?.Rows ?? []) as Json[]) {
    const x = num(row?.COORD_X, NaN);
    const y = num(row?.COORD_Y, NaN);
    const key = num(row?.NUM_ANOT, NaN);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(key)) continue;
    const action = String(row?.ID_ACTION ?? "");
    const made = action.includes("M") && !action.includes("A") ? true : num(row?.POINTS) > 0;
    map.set(key, {
      ...convertCoord(x, y),
      points: made ? num(row?.POINTS) : num(row?.POINTS) || 0,
      made,
      fastBreak: String(row?.FASTBREAK ?? "0") === "1",
    });
  }
  return map;
}

function buildPlays(pbp: Json | null, points: Json | null, homeCode: string, awayCode: string) {
  if (!pbp) return [];
  const coords = shotCoords(points);
  const plays: Json[] = [];
  let homeScore = 0;
  let awayScore = 0;
  const buckets: [string, number][] = [...PERIOD_KEYS];
  const extra: Json[] = pbp?.ExtraTime ?? [];
  extra.forEach((_, i) => buckets.push([`__extra_${i}`, 5 + i]));

  for (const [key, period] of buckets) {
    const list: Json[] = key.startsWith("__extra_") ? extra[Number(key.split("_")[2])] ?? [] : (pbp?.[key] ?? []);
    for (const play of list) {
      const type = String(play?.PLAYTYPE ?? "");
      const label = TYPE_LABEL[type] ?? type;
      const info = String(play?.PLAYINFO ?? "").trim();
      const teamCode = String(play?.CODETEAM ?? "").trim();
      const athleteId = String(play?.PLAYER_ID ?? "").trim();
      const athleteName = nameOf(play?.PLAYER);
      const shooting = type === "2FGM" || type === "2FGA" || type === "3FGM" || type === "3FGA";
      const scoring = type === "2FGM" || type === "3FGM" || type === "FTM";
      const pointsScored = type === "2FGM" ? 2 : type === "3FGM" ? 3 : type === "FTM" ? 1 : 0;
      if (pointsScored) {
        if (teamCode === homeCode) homeScore += pointsScored;
        else if (teamCode === awayCode) awayScore += pointsScored;
      }
      const cumulativeHome = play?.POINTS_A === null || play?.POINTS_A === undefined ? homeScore : num(play.POINTS_A);
      const cumulativeAway = play?.POINTS_B === null || play?.POINTS_B === undefined ? awayScore : num(play.POINTS_B);
      const seq = num(play?.NUMBEROFPLAY, plays.length + 1);
      const coord = shooting ? coords.get(seq) : undefined;
      const text = [athleteName !== "—" ? athleteName : "", info || label].filter(Boolean).join(" ").trim();
      plays.push({
        id: `${seq}`,
        sequenceNumber: seq,
        period: { number: period },
        clock: { displayValue: String(play?.MARKERTIME ?? "") },
        text,
        team: { id: teamCode, abbreviation: (teamCode || "").slice(0, 4) },
        scoringPlay: scoring,
        scoreValue: pointsScored,
        homeScore: cumulativeHome,
        awayScore: cumulativeAway,
        shootingPlay: shooting,
        pointsAttempted: type.startsWith("3") ? 3 : type.startsWith("2") ? 2 : 0,
        coordinate: coord ? { x: coord.x, y: coord.y } : undefined,
        fastBreak: coord?.fastBreak ?? false,
        participants: athleteId ? [{ athlete: { id: athleteId, displayName: athleteName } }] : [],
        type: { text: `${label}${info && info !== label ? ` ${info}` : ""}` },
      });
    }
  }
  return plays.sort((a, b) => num(a.sequenceNumber) - num(b.sequenceNumber));
}

function linescoresOf(side: Json, pbp: Json | null, away: boolean): { displayValue: string; value: number }[] {
  const partials = side?.partials ?? {};
  const base = [partials.partials1, partials.partials2, partials.partials3, partials.partials4];
  const extra = Object.values(partials.extraPeriods ?? {});
  const values = [...base, ...extra].map((v) => num(v));
  if (pbp && values.every((v) => v === 0)) {
    const quarters = [1, 2, 3, 4].map((period) => {
      const key = PERIOD_KEYS.find(([, p]) => p === period)?.[0] ?? "FirstQuarter";
      return ((pbp?.[key] ?? []) as Json[]).reduce((sum, p) => sum + quarterPoints(p, away), 0);
    });
    return quarters.map((v) => ({ displayValue: String(v), value: v }));
  }
  return values.map((v) => ({ displayValue: String(v), value: v }));
}

function quarterPoints(play: Json, away: boolean): number {
  const type = String(play?.PLAYTYPE ?? "");
  if (type !== "2FGM" && type !== "3FGM" && type !== "FTM") return 0;
  const side = away ? "POINTS_B" : "POINTS_A";
  return num(play?.[side]) > 0 ? 0 : 0;
}

export async function getGameSummary(eventId: string, revalidate = 45): Promise<Json | null> {
  const raw = await rawSeasonGames();
  const gameRaw = raw.find((g) => String(g.gameCode) === String(eventId));
  if (!gameRaw) return null;
  const records = recordsFromGames(raw);
  const game = normalizeGame(gameRaw, records);
  const played = Boolean(gameRaw.played) || game.status.state === "in";
  const [stats, pbp, points] = await Promise.all([
    played ? getGameStats(eventId, gameRaw.played ? 3600 : 30) : Promise.resolve(null),
    played ? getPlayByPlay(eventId, gameRaw.played ? 3600 : 30) : Promise.resolve(null),
    played ? getPoints(eventId, gameRaw.played ? 3600 : 30) : Promise.resolve(null),
  ]);

  const competitors = [
    {
      id: game.away.id,
      uid: `s:40~l:52~t:${game.away.id}`,
      homeAway: "away",
      team: {
        id: game.away.id,
        displayName: game.away.name,
        shortDisplayName: game.away.shortName,
        abbreviation: game.away.abbr,
        logo: game.away.logo,
      },
      score: game.away.score,
      winner: game.away.winner,
      linescores: stats ? linescoresOf(gameRaw.road, pbp, true) : [],
      records: [{ name: "overall", summary: game.away.records.overall }],
    },
    {
      id: game.home.id,
      uid: `s:40~l:52~t:${game.home.id}`,
      homeAway: "home",
      team: {
        id: game.home.id,
        displayName: game.home.name,
        shortDisplayName: game.home.shortName,
        abbreviation: game.home.abbr,
        logo: game.home.logo,
      },
      score: game.home.score,
      winner: game.home.winner,
      linescores: stats ? linescoresOf(gameRaw.local, pbp, false) : [],
      records: [{ name: "overall", summary: game.home.records.overall }],
    },
  ];

  const boxscore = stats
    ? {
        teams: [
          { team: { id: game.home.id }, statistics: boxScoreSide(stats.local) },
          { team: { id: game.away.id }, statistics: boxScoreSide(stats.road) },
        ],
        players: [
          {
            team: { id: game.home.id },
            statistics: [
              {
                keys: PLAYER_STAT_KEYS,
                athletes: (stats.local?.players ?? []).map(playerRow),
              },
            ],
          },
          {
            team: { id: game.away.id },
            statistics: [
              {
                keys: PLAYER_STAT_KEYS,
                athletes: (stats.road?.players ?? []).map(playerRow),
              },
            ],
          },
        ],
      }
    : undefined;

  return {
    header: {
      id: game.id,
      competitions: [
        {
          id: game.id,
          date: game.date,
          competitors,
          status: {
            type: {
              state: game.status.state,
              completed: game.status.completed,
              detail: game.status.detail,
              shortDetail: game.status.short,
            },
            displayClock: game.status.displayClock,
            period: game.status.period,
          },
          venue: { fullName: game.venue },
          attendance: num(gameRaw.audience) || undefined,
          broadcasts: [],
        },
      ],
      league: { name: "EuroLeague", abbreviation: "EURO" },
    },
    boxscore,
    plays: buildPlays(pbp, points, game.home.id, game.away.id),
    pickcenter: [],
    againstTheSpread: [],
    lastFiveGames: [],
    videos: [],
    gameInfo: {
      venue: game.venue,
      attendance: num(gameRaw.audience) || undefined,
      referees: [gameRaw.referee1, gameRaw.referee2, gameRaw.referee3].filter(Boolean),
    },
  };
}

export function gameFromSummary(summary: Json, eventId: string): Game | null {
  const comp = summary?.header?.competitions?.[0];
  if (!comp) return null;
  const competitors: Json[] = comp.competitors ?? [];
  const home = competitors.find((c) => c.homeAway === "home");
  const away = competitors.find((c) => c.homeAway === "away");
  if (!home?.team?.id || !away?.team?.id) return null;
  return {
    id: String(eventId),
    date: comp.date ?? "",
    name: `${away.team.displayName} vs ${home.team.displayName}`,
    shortName: `${away.team.abbreviation} @ ${home.team.abbreviation}`,
    status: {
      state: comp.status?.type?.state ?? "pre",
      completed: Boolean(comp.status?.type?.completed),
      detail: comp.status?.type?.detail ?? "",
      short: comp.status?.type?.shortDetail ?? "",
      displayClock: comp.status?.displayClock,
      period: comp.status?.period,
    },
    home: {
      id: String(home.team.id),
      name: home.team.displayName,
      shortName: home.team.shortDisplayName ?? home.team.displayName,
      abbr: home.team.abbreviation ?? "",
      logo: home.team.logo ?? "",
      score: num(home.score),
      winner: Boolean(home.winner),
      records: { overall: home.records?.[0]?.summary },
    },
    away: {
      id: String(away.team.id),
      name: away.team.displayName,
      shortName: away.team.shortDisplayName ?? away.team.displayName,
      abbr: away.team.abbreviation ?? "",
      logo: away.team.logo ?? "",
      score: num(away.score),
      winner: Boolean(away.winner),
      records: { overall: away.records?.[0]?.summary },
    },
    venue: comp.venue?.fullName,
    odds: undefined,
  };
}

/** EuroLeague non fornisce quote: il mercato resta vuoto e la UI lo dichiara. */
export function marketsFromSummary(_summary: Json): Market[] {
  return [];
}

/* ------------------------------------------------------------- players ---- */

interface Person {
  id: string;
  name: string;
  shortName: string;
  jersey?: string;
  position?: string;
  headshot?: string;
  age?: number;
  height?: number;
  weight?: number;
  country?: string;
  birthDate?: string;
  clubId: string;
  type: string;
}

let peopleCache: { at: number; people: Person[] } | null = null;

function personFromRaw(raw: Json): Person | null {
  const p = raw?.person ?? {};
  const id = String(p.code ?? "").trim();
  if (!id) return null;
  const birth = p.birthDate ? new Date(p.birthDate) : null;
  const age = birth ? Math.floor((Date.now() - birth.getTime()) / (365.25 * 24 * 3600 * 1000)) : undefined;
  return {
    id,
    name: nameOf(p.name),
    shortName: nameOf(p.abbreviatedName || p.name),
    jersey: raw?.dorsalRaw || raw?.dorsal || undefined,
    position: raw?.positionName ?? undefined,
    headshot: p.images?.headshot ?? raw?.images?.headshot ?? undefined,
    age,
    height: num(p.height) || undefined,
    weight: num(p.weight) || undefined,
    country: p.country?.name,
    birthDate: p.birthDate,
    clubId: String(raw?.club?.code ?? ""),
    type: String(raw?.type ?? ""),
  };
}

async function getPeople(): Promise<Person[]> {
  if (peopleCache && Date.now() - peopleCache.at < 60 * 60_000) return peopleCache.people;
  // The people endpoint is paginated: without a limit only the first page is returned
  // and most player pages would 404.
  const data = await once(`people:${SEASON_CODE}:1000`, `${HOST}/v2/competitions/E/seasons/${SEASON_CODE}/people?limit=1000`, 21600);
  const people = ((data?.data ?? []) as Json[])
    .map(personFromRaw)
    .filter((p): p is Person => Boolean(p && p.type === "J"));
  if (people.length) peopleCache = { at: Date.now(), people };
  return people;
}

export async function getRoster(teamId: string): Promise<RosterPlayer[]> {
  const people = await getPeople();
  return people
    .filter((p) => p.clubId === teamId)
    .map((p) => ({
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      jersey: p.jersey,
      position: p.position,
      headshot: p.headshot,
      age: p.age,
      experience: undefined,
      salary: undefined,
      yearsRemaining: undefined,
      injuryStatus: undefined,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface PlayerSearchResult {
  id: string;
  name: string;
  teamName?: string;
  headshot?: string;
}

export async function searchEspnPlayers(query: string, limit = 8): Promise<PlayerSearchResult[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const people = await getPeople();
  const clubs = await getClubs();
  const byCode = new Map(clubs.map((c) => [c.code, c]));
  return people
    .filter((p) => p.name.toLowerCase().includes(q))
    .slice(0, limit)
    .map((p) => ({
      id: p.id,
      name: p.name,
      teamName: byCode.get(p.clubId)?.name,
      headshot: p.headshot,
    }));
}

interface PlayerStatRow {
  code: string;
  name: string;
  age?: number;
  headshot?: string;
  teamCode: string;
  teamName: string;
  teamLogo: string;
  raw: Json;
}

let playerStatsCache: { at: number; rows: PlayerStatRow[] } | null = null;

async function playerStatsBoard(): Promise<PlayerStatRow[]> {
  if (playerStatsCache && Date.now() - playerStatsCache.at < 5 * 60_000) return playerStatsCache.rows;
  const data = await once(
    `playerstats:${SEASON_CODE}`,
    `${HOST}/v3/competitions/E/statistics/players/traditional?SeasonMode=Single&SeasonCode=${SEASON_CODE}&statisticMode=PerGame&limit=500`,
    300,
  );
  const rows: PlayerStatRow[] = ((data?.players ?? []) as Json[]).map((row) => ({
    code: String(row?.player?.code ?? ""),
    name: nameOf(row?.player?.name),
    age: num(row?.player?.age) || undefined,
    headshot: row?.player?.imageUrl,
    teamCode: String(row?.player?.team?.code ?? ""),
    teamName: row?.player?.team?.name ?? "",
    teamLogo: row?.player?.team?.imageUrl ?? "",
    raw: row,
  }));
  if (rows.length) playerStatsCache = { at: Date.now(), rows };
  return rows;
}

export interface StatLeader {
  id: string;
  name: string;
  teamAbbr?: string;
  teamName?: string;
  headshot?: string;
  gp: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
}

const SORT_FIELD: Record<string, string> = {
  "offensive.avgPoints": "pointsScored",
  "general.avgRebounds": "totalRebounds",
  "offensive.avgAssists": "assists",
  "defensive.avgSteals": "steals",
  "defensive.avgBlocks": "blocks",
};

export async function getStatLeaders(sort = "offensive.avgPoints", limit = 10): Promise<StatLeader[]> {
  const rows = await playerStatsBoard();
  const field = SORT_FIELD[sort] ?? "pointsScored";
  return rows
    .filter((r) => num(r.raw.gamesPlayed) >= 3)
    .sort((a, b) => num(b.raw[field]) - num(a.raw[field]))
    .slice(0, limit)
    .map((r) => ({
      id: r.code,
      name: r.name,
      teamAbbr: r.teamCode,
      teamName: r.teamName,
      headshot: r.headshot,
      gp: num(r.raw.gamesPlayed),
      ppg: num(r.raw.pointsScored),
      rpg: num(r.raw.totalRebounds),
      apg: num(r.raw.assists),
      spg: num(r.raw.steals),
      bpg: num(r.raw.blocks),
    }));
}

const OVERVIEW_NAMES = [
  "gamesPlayed",
  "avgMinutes",
  "avgPoints",
  "avgRebounds",
  "avgAssists",
  "avgSteals",
  "avgBlocks",
  "avgTurnovers",
  "avgFouls",
  "fieldGoalPct",
  "threePointPct",
  "freeThrowPct",
];

const GAME_LOG_NAMES = [
  "minutes",
  "points",
  "totalRebounds",
  "assists",
  "steals",
  "blocks",
  "turnovers",
  "fouls",
  "fieldGoalPct",
  "threePointPct",
  "freeThrowPct",
];

function playerMatch(player: Json, id: string) {
  return String(player?.player?.person?.code ?? "") === id;
}

function gameLine(player: Json) {
  const s = player?.stats ?? {};
  const fgm = num(s.fieldGoalsMadeTotal);
  const fga = num(s.fieldGoalsAttemptedTotal);
  const tpm = num(s.fieldGoalsMade3);
  const tpa = num(s.fieldGoalsAttempted3);
  const ftm = num(s.freeThrowsMade);
  const fta = num(s.freeThrowsAttempted);
  return [
    Math.round((num(s.timePlayed) / 60) * 10) / 10,
    num(s.points),
    num(s.totalRebounds),
    num(s.assistances),
    num(s.steals),
    num(s.blocksFavour),
    num(s.turnovers),
    num(s.foulsCommited),
    fga ? Math.round((fgm / fga) * 1000) / 10 : 0,
    tpa ? Math.round((tpm / tpa) * 1000) / 10 : 0,
    fta ? Math.round((ftm / fta) * 1000) / 10 : 0,
  ];
}

export async function getAthleteOverview(athleteId: string): Promise<Json | null> {
  const rows = await playerStatsBoard();
  const row = rows.find((r) => r.code === athleteId);
  if (!row) return null;
  const raw = row.raw;
  const seasonStats = [
    num(raw.gamesPlayed),
    num(raw.minutesPlayed),
    num(raw.pointsScored),
    num(raw.totalRebounds),
    num(raw.assists),
    num(raw.steals),
    num(raw.blocks),
    num(raw.turnovers),
    num(raw.foulsCommited),
    num(raw.twoPointersAttempted) + num(raw.threePointersAttempted)
      ? ((num(raw.twoPointersMade) + num(raw.threePointersMade)) /
          (num(raw.twoPointersAttempted) + num(raw.threePointersAttempted))) *
        100
      : 0,
    num(raw.threePointersPercentage),
    num(raw.freeThrowsPercentage),
  ];

  const { games } = await normalizedSeason();
  const teamGames = games
    .filter((g) => g.status.completed && (g.home.id === row.teamCode || g.away.id === row.teamCode))
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
    .slice(0, 10);

  const events: Json[] = [];
  let cursor = 0;
  const workers = Array.from({ length: 4 }, async () => {
    while (cursor < teamGames.length) {
      const game = teamGames[cursor++];
      const stats = await getGameStats(game.id, 3600);
      if (!stats) continue;
      const isHome = game.home.id === row.teamCode;
      const side = isHome ? stats.local : stats.road;
      const line = (side?.players ?? []).find((p: Json) => playerMatch(p, athleteId));
      if (!line) continue;
      const opp = isHome ? game.away : game.home;
      events.push({
        eventId: game.id,
        gameDate: game.date,
        opponent: { abbreviation: opp.abbr, displayName: opp.shortName },
        gameResult: (isHome ? game.home.score > game.away.score : game.away.score > game.home.score) ? "W" : "L",
        stats: gameLine(line),
      });
    }
  });
  await Promise.all(workers);
  events.sort((a, b) => +new Date(b.gameDate) - +new Date(a.gameDate));

  return {
    statistics: {
      displayName: "EuroLeague",
      names: OVERVIEW_NAMES,
      splits: [{ displayName: "Regular Season", stats: seasonStats }],
    },
    gameLog: { statistics: [{ names: GAME_LOG_NAMES, events }] },
  };
}

/** Identità del giocatore dal registro persone della lega. */
export async function getAthleteSummary(athleteId: string): Promise<Json | null> {
  const people = await getPeople();
  const person = people.find((p) => p.id === athleteId);
  if (!person) {
    // Fallback: the season stats board still knows the player even when the
    // registry page does not include him (late signings, two-way deals).
    const rows = await playerStatsBoard();
    const row = rows.find((r) => r.code === athleteId);
    if (!row) return null;
    return {
      athlete: {
        id: athleteId,
        displayName: row.name,
        shortName: row.name,
        headshot: { href: row.headshot ?? "" },
        teamShortName: row.teamCode,
        teamName: row.teamName,
      },
    };
  }
  const clubs = await getClubs();
  const club = clubs.find((c) => c.code === person.clubId);
  return {
    athlete: {
      id: person.id,
      displayName: person.name,
      shortName: person.shortName,
      jersey: person.jersey,
      position: { abbreviation: person.position ?? "—" },
      age: person.age,
      displayHeight: person.height ? `${person.height} cm` : undefined,
      displayWeight: person.weight ? `${person.weight} kg` : undefined,
      headshot: { href: person.headshot ?? "" },
      teamId: person.clubId,
      teamName: club?.name,
      teamShortName: club?.tvCode,
      teamLogos: club?.crest ? [{ href: club.crest }] : [],
    },
  };
}

export async function getAthleteStats(athleteId: string): Promise<Json | null> {
  return getAthleteOverview(athleteId);
}

/** Non esiste un endpoint core EuroLeague equivalente: il profilo usa il registro persone. */
export async function getAthleteCore(_athleteId: string): Promise<Json | null> {
  return null;
}

/** I contratti EuroLeague non sono pubblici: nessun dato inventato. */
export async function getContract(_athleteId: string): Promise<PlayerContract | null> {
  return null;
}

/* --------------------------------------------------------------- injuries --- */

/**
 * EuroLeague Basketball non pubblica un feed strutturato degli infortuni.
 * Restituiamo una lista vuota invece di inventare indisponibili: le pagine
 * dichiarano esplicitamente che il dato non è disponibile.
 */
export async function getInjuries(): Promise<Injury[]> {
  return [];
}

/* ------------------------------------------------------------------ news --- */

const NEWS_FEED = "https://www.eurohoops.net/en/feed/";

function stripHtml(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&#8217;|&#39;|&apos;/g, "'")
    .replace(/&#8211;|&ndash;/g, "–")
    .replace(/&#8220;|&#8221;|&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function cdata(value: string): string {
  return stripHtml(value.replace(/<!\[CDATA\[/g, "").replace(/\]\]>/g, ""));
}

export async function getNews(limit = 8): Promise<NewsItem[]> {
  const xml = await getText(NEWS_FEED, 300);
  if (!xml) return [];
  const items = xml.match(/<item[\s\S]*?<\/item>/g) ?? [];
  return items
    .map((item, index) => {
      const pick = (tag: string) => {
        const m = item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
        return m ? cdata(m[1]) : "";
      };
      const link = pick("link") || item.match(/<guid[^>]*>([\s\S]*?)<\/guid>/)?.[1] || "";
      const image =
        item.match(/<media:content[^>]*url="([^"]+)"/)?.[1] ??
        item.match(/<enclosure[^>]*url="([^"]+)"/)?.[1] ??
        item.match(/<img[^>]*src="([^"]+)"/)?.[1];
      return {
        id: `${index}-${link.slice(-24)}`,
        headline: pick("title"),
        description: pick("description").slice(0, 220),
        published: pick("pubDate") || new Date().toISOString(),
        image,
        link,
        byline: "Eurohoops",
      };
    })
    .filter((n) => n.headline && n.link)
    .slice(0, limit);
}

/* ---------------------------------------------------- tiri concessi -------- */

export interface OpponentShooting {
  fgPct: number;
  threePct: number;
  games: number;
}

const opponentShootingCache = new Map<string, { at: number; data: OpponentShooting }>();

/**
 * Percentuali al tiro concesse agli avversari, aggregate sui box score delle
 * partite giocate. L'API della lega espone solo le statistiche proprie, quindi
 * il dato difensivo va ricostruito dal lato avversario di ogni gara.
 */
export async function getOpponentShooting(teamId: string): Promise<OpponentShooting> {
  const hit = opponentShootingCache.get(teamId);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.data;

  const { games } = await normalizedSeason();
  const played = games
    .filter((g) => g.status.completed && (g.home.id === teamId || g.away.id === teamId))
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
    .slice(0, 24);

  let fgm = 0;
  let fga = 0;
  let tpm = 0;
  let tpa = 0;
  let counted = 0;
  let cursor = 0;

  const workers = Array.from({ length: 5 }, async () => {
    while (cursor < played.length) {
      const game = played[cursor++];
      const stats = await getGameStats(game.id, 3600);
      if (!stats) continue;
      // I totali di squadra stanno in `total`: `team` contiene solo segnaposto a zero.
      const opponent = (game.home.id === teamId ? stats.road : stats.local)?.total ?? {};
      const oppFga = num(opponent.fieldGoalsAttemptedTotal);
      if (!oppFga) continue;
      fgm += num(opponent.fieldGoalsMadeTotal);
      fga += oppFga;
      tpm += num(opponent.fieldGoalsMade3);
      tpa += num(opponent.fieldGoalsAttempted3);
      counted += 1;
    }
  });
  await Promise.all(workers);

  const data: OpponentShooting = {
    fgPct: fga ? (fgm / fga) * 100 : 0,
    threePct: tpa ? (tpm / tpa) * 100 : 0,
    games: counted,
  };
  if (opponentShootingCache.size > 40) opponentShootingCache.clear();
  opponentShootingCache.set(teamId, { at: Date.now(), data });
  return data;
}

export interface OpponentShootingRank extends OpponentShooting {
  fgRank: number;
  threeRank: number;
  of: number;
}

let leagueOpponentCache: { at: number; data: Record<string, OpponentShootingRank> } | null = null;

/**
 * Tiri concessi di tutta la lega in un solo passaggio sui box score delle gare
 * concluse: serve per dare un rango alle percentuali difensive, che la lega non
 * pubblica. Costa una lettura per partita, poi resta in cache un'ora.
 */
export async function getLeagueOpponentShooting(): Promise<Record<string, OpponentShootingRank>> {
  if (leagueOpponentCache && Date.now() - leagueOpponentCache.at < 60 * 60_000) return leagueOpponentCache.data;

  const { games } = await normalizedSeason();
  const completed = games.filter((g) => g.status.completed);
  const acc = new Map<string, { fgm: number; fga: number; tpm: number; tpa: number; games: number }>();
  let cursor = 0;

  const bump = (teamId: string, side: Json | undefined) => {
    const total = side?.total ?? {};
    const fga = num(total.fieldGoalsAttemptedTotal);
    if (!teamId || !fga) return;
    const row = acc.get(teamId) ?? { fgm: 0, fga: 0, tpm: 0, tpa: 0, games: 0 };
    row.fgm += num(total.fieldGoalsMadeTotal);
    row.fga += fga;
    row.tpm += num(total.fieldGoalsMade3);
    row.tpa += num(total.fieldGoalsAttempted3);
    row.games += 1;
    acc.set(teamId, row);
  };

  const workers = Array.from({ length: 6 }, async () => {
    while (cursor < completed.length) {
      const game = completed[cursor++];
      const stats = await getGameStats(game.id, 3600);
      if (!stats) continue;
      // Il lato avversario di ogni gara dice quanto ha concesso la difesa.
      bump(game.home.id, stats.road);
      bump(game.away.id, stats.local);
    }
  });
  await Promise.all(workers);

  const rows = [...acc.entries()].map(([teamId, row]) => ({
    teamId,
    fgPct: row.fga ? (row.fgm / row.fga) * 100 : 0,
    threePct: row.tpa ? (row.tpm / row.tpa) * 100 : 0,
    games: row.games,
  }));

  const fgValues = rows.map((r) => r.fgPct).filter((v) => v > 0);
  const threeValues = rows.map((r) => r.threePct).filter((v) => v > 0);
  const of = rows.filter((r) => r.games > 0).length;

  const data: Record<string, OpponentShootingRank> = {};
  for (const row of rows) {
    // Concedere meno è meglio: rango 1 = difesa più ermetica dal tiro.
    const fgRank = row.fgPct > 0 ? 1 + fgValues.filter((v) => v < row.fgPct - 1e-9).length : of;
    const threeRank = row.threePct > 0 ? 1 + threeValues.filter((v) => v < row.threePct - 1e-9).length : of;
    data[row.teamId] = { fgPct: row.fgPct, threePct: row.threePct, games: row.games, fgRank, threeRank, of };
  }

  leagueOpponentCache = { at: Date.now(), data };
  return data;
}
