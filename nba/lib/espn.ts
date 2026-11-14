/**
 * ESPN data layer.
 * All data comes from ESPN's public JSON endpoints (no API key required).
 * Every fetch is defensive: a failed source degrades the UI, it never breaks the page.
 */

const SITE = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba";
const COMMON = "https://site.api.espn.com/apis/common/v3/sports/basketball/nba";
const CORE = "https://sports.core.api.espn.com/v2/sports/basketball/leagues/nba";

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

export interface Market {
  provider: string;
  details?: string;
  spread?: number; // home perspective (negative = home favored)
  total?: number;
  overOdds?: number; // american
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
  status: string; // Out, Day-To-Day, Questionable...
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

/* ---------------------------------------------------------------- fetch --- */

const memo = new Map<string, Promise<Json>>();

async function getJson(url: string, revalidate = 120, attempts = 2): Promise<Json | null> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
          Accept: "application/json",
        },
        next: { revalidate },
        signal: AbortSignal.timeout(14000),
      });
      if (res.ok) return (await res.json()) as Json;
      // A transient 429/5xx is worth one retry; permanent errors are not.
      if (res.status !== 429 && res.status < 500) return null;
    } catch {
      // Retry network timeouts and resets once.
    }
    if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, 350));
  }
  return null;
}

/** De-duplicates identical requests inside a single render pass. */
function once(key: string, url: string, revalidate = 120): Promise<Json | null> {
  if (!memo.has(key)) {
    const p = getJson(url, revalidate).finally(() => {
      // keep short-lived memo only for the duration of a render burst
      setTimeout(() => memo.delete(key), 1500);
    });
    memo.set(key, p as Promise<Json>);
  }
  return memo.get(key) as Promise<Json | null>;
}

function num(v: unknown): number | undefined {
  const n = typeof v === "string" ? Number(v) : (v as number);
  return typeof n === "number" && Number.isFinite(n) ? n : undefined;
}

/* ----------------------------------------------------------- scoreboard --- */

export function ymd(d: Date): string {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
}

export function teamRef(t: Json): TeamRef {
  return {
    id: String(t?.id ?? ""),
    name: t?.displayName ?? t?.name ?? "—",
    shortName: t?.shortDisplayName ?? t?.name ?? "—",
    abbr: t?.abbreviation ?? "—",
    logo: t?.logo ?? t?.logos?.[0]?.href ?? "",
    color: t?.color ? `#${t.color}` : undefined,
  };
}

function normalizeMarket(raw: Json): Market | undefined {
  if (!raw) return undefined;
  const provider = raw.provider?.name ?? "Consensus";
  const home = raw.homeTeamOdds ?? {};
  const away = raw.awayTeamOdds ?? {};
  return {
    provider,
    details: raw.details,
    spread: num(raw.spread),
    total: num(raw.overUnder),
    overOdds: num(raw.overOdds),
    underOdds: num(raw.underOdds),
    homeML: num(home.moneyLine),
    awayML: num(away.moneyLine),
    homeSpreadOdds: num(home.spreadOdds),
    awaySpreadOdds: num(away.spreadOdds),
    homeFav: typeof home.favorite === "boolean" ? home.favorite : undefined,
    openTotal: num(raw.currentOdds?.overUnder) ?? num(raw.overUnder),
    openSpread: num(raw.open?.spread),
  };
}

function normalizeCompetitor(c: Json): Competitor {
  const recs: Json[] = c?.records ?? [];
  const pick = (name: string) => recs.find((r) => r?.name === name || r?.type === name)?.summary;
  return {
    ...teamRef(c?.team ?? {}),
    score: Number(c?.score ?? 0),
    winner: Boolean(c?.winner),
    records: {
      overall: pick("overall") ?? recs[0]?.summary,
      home: pick("home") ?? pick("Home"),
      away: pick("road") ?? pick("Road") ?? pick("away"),
      streak: pick("streak"),
    },
  };
}

export function normalizeEvent(ev: Json): Game {
  const comp = ev?.competitions?.[0] ?? {};
  const competitors: Json[] = comp.competitors ?? [];
  const homeRaw = competitors.find((c) => c.homeAway === "home") ?? competitors[0] ?? {};
  const awayRaw = competitors.find((c) => c.homeAway === "away") ?? competitors[1] ?? {};
  const oddsRaw = comp.odds?.[0] ?? ev?.odds?.[0];
  const status = comp.status ?? ev?.status ?? {};
  const st = status.type ?? {};
  const venue = comp.venue ?? {};
  const broadcasts: Json[] = comp.broadcasts ?? [];

  return {
    id: String(ev?.id ?? ""),
    date: ev?.date ?? comp.date ?? "",
    name: ev?.name ?? `${awayRaw?.team?.displayName} at ${homeRaw?.team?.displayName}`,
    shortName: ev?.shortName ?? "",
    status: {
      state: st.state === "post" ? "post" : st.state === "in" ? "in" : "pre",
      completed: Boolean(st.completed),
      detail: st.detail ?? "",
      short: st.shortDetail ?? st.description ?? "",
      clock: status.displayClock,
      period: num(status.period),
      displayClock: status.displayClock,
    },
    home: normalizeCompetitor(homeRaw),
    away: normalizeCompetitor(awayRaw),
    venue: venue.fullName,
    city: [venue.address?.city, venue.address?.state].filter(Boolean).join(", "),
    broadcast: broadcasts.flatMap((b) => b?.names ?? []).join(", ") || comp.broadcast,
    odds: normalizeMarket(oddsRaw),
    link: ev?.links?.[0]?.href,
    tickets: comp.tickets?.[0]?.links?.[0]?.href,
  };
}

export async function getScoreboard(date?: string): Promise<Game[]> {
  const url = date ? `${SITE}/scoreboard?dates=${date}` : `${SITE}/scoreboard`;
  const data = await once(`sb:${date ?? "today"}`, url, 60);
  const events: Json[] = data?.events ?? [];
  return events.map(normalizeEvent).sort((a, b) => +new Date(a.date) - +new Date(b.date));
}

/** Returns the next slate that actually has games (today, tomorrow, then yesterday). */
export async function getSlate(): Promise<{ games: Game[]; date: string; label: string }> {
  const now = new Date();
  const candidates = [0, 1, -1, 2];
  for (const offset of candidates) {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    const games = await getScoreboard(ymd(d));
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
      const dayLabel = d.toLocaleDateString("it-IT", { day: "2-digit", month: "short" });
      return { games, date: ymd(d), label: `${base} · ${dayLabel}` };
    }
  }
  return { games: [], date: ymd(now), label: "Oggi" };
}

export async function getGameSummary(eventId: string, revalidate = 45): Promise<Json | null> {
  return once(`summary:${eventId}:${revalidate}`, `${SITE}/summary?event=${eventId}`, revalidate);
}

export function gameFromSummary(summary: Json, eventId: string): Game | null {
  const comp = summary?.header?.competitions?.[0];
  if (!comp) return null;
  const game = normalizeEvent({ id: eventId, date: comp.date, competitions: [comp] });
  if (!game.home.id || !game.away.id) return null;
  return game;
}

export function marketsFromSummary(summary: Json): Market[] {
  const arr: Json[] = summary?.pickcenter ?? [];
  const out: Market[] = [];
  for (const p of arr) {
    const home = p?.homeTeamOdds ?? {};
    const away = p?.awayTeamOdds ?? {};
    const m: Market = {
      provider: p?.provider?.name ?? "Book",
      details: p?.details,
      spread: num(p?.spread),
      total: num(p?.overUnder),
      overOdds: num(p?.overOdds),
      underOdds: num(p?.underOdds),
      homeML: num(home?.moneyLine),
      awayML: num(away?.moneyLine),
      homeSpreadOdds: num(home?.spreadOdds),
      awaySpreadOdds: num(away?.spreadOdds),
      homeFav: typeof home?.favorite === "boolean" ? home.favorite : undefined,
    };
    if (typeof m.spread === "number" || typeof m.total === "number") out.push(m);
  }
  if (!out.length) {
    const c = summary?.header?.competitions?.[0];
    const fallback = normalizeMarket(c?.odds?.[0] ?? summary?.odds?.[0]);
    if (fallback) out.push(fallback);
  }
  return out;
}

/* -------------------------------------------------------------- teams ----- */

export async function getTeams(): Promise<TeamRef[]> {
  const data = await once("teams", `${SITE}/teams`, 3600);
  const arr: Json[] = data?.sports?.[0]?.leagues?.[0]?.teams ?? [];
  return arr
    .map((t) => teamRef(t?.team ?? {}))
    .filter((t) => t.id)
    .sort((a, b) => a.name.localeCompare(b.name));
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

export function parseResults(events: Json[], teamId: string, limit = 8): TeamResult[] {
  const out: TeamResult[] = [];
  for (const e of events ?? []) {
    const comp = e?.competitions?.[0];
    if (!comp?.status?.type?.completed) continue;
    const competitors: Json[] = comp.competitors ?? [];
    const me = competitors.find((c) => String(c?.team?.id) === teamId);
    const opp = competitors.find((c) => String(c?.team?.id) !== teamId);
    if (!me || !opp) continue;
    const score = (c: Json) => {
      const raw = c?.score;
      const v = typeof raw === "object" ? raw?.value : raw;
      return Number(v ?? 0);
    };
    out.push({
      gameId: String(e.id),
      date: e.date ?? "",
      opponent: teamRef(opp.team ?? {}),
      isHome: me.homeAway === "home",
      teamScore: score(me),
      oppScore: score(opp),
      won: Boolean(me.winner),
    });
  }
  return out.sort((a, b) => +new Date(b.date) - +new Date(a.date)).slice(0, limit);
}

export async function getTeamStats(teamId: string): Promise<Record<string, number>> {
  const data = await once(`teamstats:${teamId}`, `${SITE}/teams/${teamId}/statistics`, 900);
  const out: Record<string, number> = {};
  const cats: Json[] = data?.results?.stats?.categories ?? [];
  for (const cat of cats) {
    for (const s of cat?.stats ?? []) {
      const v = num(s?.value);
      if (typeof v === "number") out[s.name] = v;
    }
  }
  return out;
}

export async function getStandings(): Promise<Record<string, TeamSeason>> {
  const data = await once("standings", "https://site.api.espn.com/apis/v2/sports/basketball/nba/standings", 300);
  const out: Record<string, TeamSeason> = {};

  const walk = (node: Json) => {
    const entries: Json[] = node?.standings?.entries ?? [];
    for (const e of entries) {
      const id = String(e?.team?.id ?? "");
      if (!id) continue;
      const stats: Json[] = e?.stats ?? [];
      const s = (n: string) => stats.find((x) => x?.name === n);
      const val = (n: string) => num(s(n)?.value) ?? 0;
      const disp = (n: string) => s(n)?.displayValue as string | undefined;
      out[id] = {
        teamId: id,
        wins: val("wins"),
        losses: val("losses"),
        winPct: val("winPercent"),
        pf: val("avgPointsFor"),
        pa: val("avgPointsAgainst"),
        diff: val("differential"),
        streak: disp("streak") ?? "—",
        seed: val("playoffSeed") || undefined,
        home: disp("Home"),
        away: disp("Road"),
        last10: disp("Last Ten Games"),
        gp: val("wins") + val("losses"),
      };
    }
    for (const child of node?.children ?? []) walk(child);
  };
  walk(data);
  return out;
}

export async function getInjuries(): Promise<Injury[]> {
  const data = await once(
    "injuries",
    "https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba/injuries",
    300,
  );
  const out: Injury[] = [];
  for (const team of data?.injuries ?? []) {
    const t = team?.team ?? {};
    for (const inj of team?.injuries ?? []) {
      const a = inj?.athlete ?? {};
      out.push({
        athleteId: String(a?.id ?? ""),
        name: a?.displayName ?? "—",
        headshot: a?.headshot?.href,
        position: a?.position?.abbreviation,
        status: inj?.status ?? "—",
        date: inj?.date,
        comment: inj?.details?.detail ?? inj?.longComment ?? inj?.shortComment,
        teamId: String(t?.id ?? ""),
        teamName: t?.displayName ?? "—",
        teamAbbr: t?.abbreviation ?? "",
        teamLogo: t?.logo,
      });
    }
  }
  return out;
}

export async function getTeamSchedule(teamId: string): Promise<Json[]> {
  const data = await once(`schedule:${teamId}`, `${SITE}/teams/${teamId}/schedule`, 900);
  return (data?.events ?? []) as Json[];
}

/** Most recent completed game id for a team (used for shot charts and recent form). */
export async function getLastGameId(teamId: string, before?: string): Promise<string | null> {
  const events = await getTeamSchedule(teamId);
  const cutoff = before ? +new Date(before) : Date.now();
  const done = events
    .filter((e) => e?.competitions?.[0]?.status?.type?.completed)
    .filter((e) => +new Date(e.date) < cutoff)
    .sort((a, b) => +new Date(b.date) - +new Date(a.date));
  return done[0]?.id ? String(done[0].id) : null;
}

export async function getNews(limit = 8): Promise<NewsItem[]> {
  const data = await once("news", `${SITE}/news`, 120);
  const arts: Json[] = data?.articles ?? [];
  return arts.slice(0, limit).map((a) => ({
    id: String(a?.id ?? a?.dataSourceIdentifier ?? Math.random()),
    headline: a?.headline ?? "",
    description: a?.description ?? "",
    published: a?.published ?? "",
    image: a?.images?.[0]?.url,
    link: a?.links?.web?.href ?? a?.links?.[0]?.href,
    byline: a?.byline,
  }));
}

/* ------------------------------------------------------------- players ---- */

export async function getAthleteOverview(athleteId: string): Promise<Json | null> {
  return once(`overview:${athleteId}`, `${COMMON}/athletes/${athleteId}/overview`, 600);
}

/** Identity record on the site host (the core host is not reachable from Workers). */
export async function getAthleteSummary(athleteId: string): Promise<Json | null> {
  return once(`asum:${athleteId}`, `${COMMON}/athletes/${athleteId}`, 1800);
}

export async function getAthleteStats(athleteId: string): Promise<Json | null> {
  return once(`astats:${athleteId}`, `${COMMON}/athletes/${athleteId}/stats`, 900);
}

export async function getAthleteCore(athleteId: string): Promise<Json | null> {
  return once(`acore:${athleteId}`, `${CORE}/athletes/${athleteId}`, 3600);
}

export interface PlayerSearchResult {
  id: string;
  name: string;
  teamName?: string;
  headshot?: string;
}

/**
 * Cheap named-player lookup. The roster index downloads all 30 teams; this
 * endpoint resolves the common "named player" case with one request and is
 * also the fallback when a cold roster index cannot be built.
 */
export async function searchEspnPlayers(query: string, limit = 8): Promise<PlayerSearchResult[]> {
  const q = query.trim();
  if (!q) return [];
  const data = await getJson(
    `https://site.web.api.espn.com/apis/search/v2?region=us&lang=en&query=${encodeURIComponent(q)}&limit=${limit}&type=player`,
    600,
  );
  const group = (data?.results ?? []).find((result: Json) => result?.type === "player");
  const contents: Json[] = group?.contents ?? [];
  const out: PlayerSearchResult[] = [];
  for (const item of contents) {
    const league = String(item?.defaultLeagueSlug ?? "");
    const description = String(item?.description ?? "");
    if (league !== "nba" && description !== "NBA") continue;
    const uid = String(item?.uid ?? "");
    const id =
      uid.match(/~a:(\d+)/)?.[1] ??
      String(item?.link?.web ?? "").match(/\/id\/(\d+)/)?.[1] ??
      "";
    const name = String(item?.displayName ?? "").trim();
    if (!id || !name) continue;
    out.push({
      id,
      name,
      teamName: typeof item?.subtitle === "string" ? item.subtitle : undefined,
      headshot: typeof item?.image?.default === "string" ? item.image.default : undefined,
    });
  }
  return out;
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

/** League leaderboard by average stat (ESPN byathlete endpoint). */
export async function getStatLeaders(sort = "offensive.avgPoints", limit = 10): Promise<StatLeader[]> {
  const url = `${COMMON}/statistics/byathlete?region=us&lang=en&contentorigin=espn&isqualified=true&page=1&limit=${limit}&sort=${encodeURIComponent(sort)}%3Adesc`;
  const data = await once(`leaders:${sort}:${limit}`, url, 300);
  if (!data?.athletes?.length) return [];

  const namesByCategory: Record<string, string[]> = {};
  for (const c of data.categories ?? []) namesByCategory[c.name] = c.names ?? [];

  return (data.athletes as Json[])
    .map((row) => {
      const values: Record<string, number> = {};
      for (const c of row?.categories ?? []) {
        const keys = namesByCategory[c.name] ?? [];
        (c.values ?? []).forEach((v: unknown, i: number) => {
          const key = keys[i];
          if (key) values[key] = Number(v);
        });
      }
      const a = row?.athlete ?? {};
      return {
        id: String(a.id ?? ""),
        name: a.displayName ?? "—",
        teamAbbr: a.teamShortName,
        teamName: a.teamName,
        headshot: a.headshot?.href,
        gp: values.gamesPlayed ?? 0,
        ppg: values.avgPoints ?? 0,
        rpg: values.avgRebounds ?? 0,
        apg: values.avgAssists ?? 0,
        spg: values.avgSteals ?? 0,
        bpg: values.avgBlocks ?? 0,
      };
    })
    .filter((l) => l.id);
}

export async function getRoster(teamId: string): Promise<RosterPlayer[]> {
  const data = await once(`roster:${teamId}`, `${SITE}/teams/${teamId}/roster`, 3600);
  const athletes: Json[] = data?.athletes ?? [];
  return athletes.map((a) => {
    const c = a?.contract ?? {};
    return {
      id: String(a?.id ?? ""),
      name: a?.displayName ?? "—",
      shortName: a?.shortName ?? a?.displayName ?? "—",
      jersey: a?.jersey,
      position: a?.position?.abbreviation,
      headshot: a?.headshot?.href,
      age: num(a?.age),
      experience: num(a?.experience?.years),
      salary: num(c?.salary),
      yearsRemaining: num(c?.yearsRemaining),
      optionType: num(c?.optionType),
      tradeKicker: num(c?.tradeKicker?.value),
      injuryStatus: a?.injuries?.[0]?.status,
    };
  });
}

/** Contract: one list call + one call per remaining season (max 4). */
export async function getContract(athleteId: string): Promise<PlayerContract | null> {
  const list = await once(`contracts:${athleteId}`, `${CORE}/athletes/${athleteId}/contracts`, 21600);
  const items: Json[] = list?.items ?? [];
  if (!items.length) return null;

  const seasons = items
    .map((i) => {
      const ref = String(i?.$ref ?? "");
      const m = ref.match(/contracts\/(\d{4})/);
      return m ? { season: Number(m[1]), ref } : null;
    })
    .filter(Boolean) as { season: number; ref: string }[];

  seasons.sort((a, b) => b.season - a.season);
  const top = seasons.slice(0, 4);
  const details = await Promise.all(
    top.map((s) => once(`contract:${athleteId}:${s.season}`, s.ref.replace("http://", "https://"), 21600)),
  );

  const years: ContractYear[] = details
    .map((d, i) =>
      d
        ? {
            season: top[i].season,
            salary: num(d.salary) ?? 0,
            yearsRemaining: num(d.yearsRemaining) ?? 0,
            optionType: num(d.optionType) ?? 0,
            active: Boolean(d.active),
            tradeKicker: num(d.tradeKicker?.value) ?? 0,
            teamId: String(d.team?.$ref ?? "").match(/teams\/(\d+)/)?.[1],
          }
        : null,
    )
    .filter(Boolean) as ContractYear[];

  years.sort((a, b) => a.season - b.season);
  const current = years.find((y) => y.active);
  // only show the current deal and the seasons still to come
  const horizon = current ? years.filter((y) => y.season >= current.season) : years;
  const shown = horizon.length ? horizon : years;
  return {
    athleteId,
    years: shown,
    totalRemaining: shown.reduce((s, y) => s + y.salary, 0),
    current: current ?? years[years.length - 1],
  };
}
