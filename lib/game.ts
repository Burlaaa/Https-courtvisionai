import {
  getGameSummary,
  getInjuries,
  getNews,
  getRoster,
  getStandings,
  getTeamStats,
  gameFromSummary,
  marketsFromSummary,
  type Game,
  type Injury,
  type Json,
  type Market,
  type RosterPlayer,
  type TeamRef,
  type TeamSeason,
} from "./euroleague";
import {
  buildMetrics,
  getRecentGame,
  leagueFromStandings,
  parseTeamPlays,
  projectGame,
  readEspnPredictor,
  round,
  type LeagueAverages,
  type Projection,
  type RecentGame,
  type TeamMetrics,
} from "./analytics";
import { buildMarket, buildPicks, topPick, type MarketView, type Pick } from "./betting";
import { buildHighlights, type Highlight } from "./highlights";
import { buildPlayerPerformances, type PlayerPerformance } from "./player-props";
import { fmtPct } from "./format";
import { buildSimulation, type GameSimulation } from "./simulation";
import { getFormsForGames, getTeamForm, type TeamForm } from "./team-form";
import { buildNewsSignals, type NewsSignal } from "./team-news";

export interface TacticalProfile {
  transition: number;
  paint: number;
  threeVolume: number;
  ballMovement: number;
  iso: number;
  pressure: number;
  pace: number;
  identity: string;
  rows: { key: string; label: string; value: string; tone: "up" | "mid" | "down"; note: string }[];
}

export interface GameAnalysis {
  game: Game;
  home: TeamMetrics;
  away: TeamMetrics;
  standings: Record<string, TeamSeason>;
  projection: Projection;
  injuries: Injury[];
  homeRecent: RecentGame | null;
  awayRecent: RecentGame | null;
  markets: Market[];
  primary: MarketView | null;
  picks: Pick[];
  bestPick?: Pick;
  playerProps: PlayerPerformance[];
  contracts: (RosterPlayer & { teamAbbr: string })[];
  tactical: { home: TacticalProfile; away: TacticalProfile };
  ats: { teamId: string; wins: number; losses: number; pushes: number }[];
  lastFive: { teamId: string; results: string[] }[];
  highlights: Highlight[];
  sourceNote: string;
  forms: { home: TeamForm; away: TeamForm };
  newsSignals: NewsSignal[];
  simulation: GameSimulation;
}

export function teamRefFromGame(game: Game, side: "home" | "away"): TeamRef {
  const t = side === "home" ? game.home : game.away;
  return { id: t.id, name: t.name, shortName: t.shortName, abbr: t.abbr, logo: t.logo };
}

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

export async function getMetricsMap(games: Game[]): Promise<Record<string, TeamMetrics>> {
  const refs = new Map<string, TeamRef>();
  for (const g of games) {
    refs.set(g.home.id, teamRefFromGame(g, "home"));
    refs.set(g.away.id, teamRefFromGame(g, "away"));
  }
  const standings = await getStandings();
  const entries = await mapLimit([...refs.entries()], 6, async ([id, ref]) => {
    const stats = await getTeamStats(id);
    return [id, buildMetrics(ref, stats, standings[id])] as const;
  });
  return Object.fromEntries(entries);
}

function tacticalProfile(
  m: TeamMetrics,
  recent: RecentGame | null,
  gamesPlayed: number,
): TacticalProfile {
  const pts = m.pf || 1;
  const box = recent?.box ?? {};
  const pbp = recent?.pbp;
  const teamPoints = recent?.teamScore || pbp?.points || pts;
  const fastBreak = box.fastBreakPoints ?? pbp?.fastBreakPoints ?? 0;
  const paint = box.pointsInPaint ?? pbp?.paintPoints ?? 0;
  const transition = fastBreak / Math.max(teamPoints, 1);
  const paintShare = paint / Math.max(teamPoints, 1);
  const threeVolume = m.threeRate;
  const ballMovement = m.astTo ? Math.min(1, m.astTo / 2.4) : 0.55;
  const iso = 1 - (pbp?.assistedShares ?? 0.55);
  const pressure = pbp ? ((pbp.steals + pbp.blocks) / Math.max(recent?.teamScore ?? 100, 60)) * 100 : 0;

  const tone = (v: number, hi: number, lo: number): "up" | "mid" | "down" => (v >= hi ? "up" : v <= lo ? "down" : "mid");

  const rows: TacticalProfile["rows"] = [
    {
      key: "pace",
      label: "Ritmo (possessi/48')",
      value: m.pace.toFixed(1),
      tone: tone(m.pace, 101, 95),
      note: m.pace >= 101 ? "gioco in campo aperto" : m.pace <= 95 ? "ritmo controllato, molti possessi lunghi" : "ritmo nella media",
    },
    {
      key: "transition",
      label: "Transizione (punti in contropiede)",
      value: fmtPct(transition, 0),
      tone: tone(transition, 0.16, 0.1),
      note: transition >= 0.16 ? "attacca subito il ferro dopo il rimbalzo" : "preferisce costruire a difesa schierata",
    },
    {
      key: "paint",
      label: "Dominio in area",
      value: fmtPct(paintShare, 0),
      tone: tone(paintShare, 0.48, 0.4),
      note: paintShare >= 0.48 ? "vive nel pitturato, tanti tiri al ferro" : "poco volume vicino al canestro",
    },
    {
      key: "three",
      label: "Volume da 3 (3PA/FGA)",
      value: fmtPct(threeVolume, 0),
      tone: tone(threeVolume, 0.4, 0.32),
      note: threeVolume >= 0.4 ? "identità perimetrale molto spinta" : "selezione più interna",
    },
    {
      key: "movement",
      label: "Circolazione palla (AST/TO)",
      value: m.astTo.toFixed(2),
      tone: tone(m.astTo, 1.8, 1.45),
      note: m.astTo >= 1.8 ? "extra-pass e pochi palle perse" : "attacchi più individuali",
    },
    {
      key: "iso",
      label: "Iso-dipendenza (tiri non assistiti)",
      value: fmtPct(iso, 0),
      tone: iso >= 0.5 ? "down" : "up",
      note: iso >= 0.5 ? "molto uno contro uno" : "buona parte dei canestri nasce da assist",
    },
    {
      key: "pressure",
      label: "Pressione difensiva (steal+block)",
      value: round(pressure, 1).toString(),
      tone: tone(pressure, 6, 4),
      note: pressure >= 6 ? "difesa aggressiva sulle linee di passaggio" : "difesa più conservativa",
    },
    {
      key: "efg",
      label: "eFG% stagionale",
      value: fmtPct(m.efg, 1),
      tone: tone(m.efg, 0.545, 0.51),
      note: m.efg >= 0.545 ? "efficienza di alto livello" : "efficienza da migliorare",
    },
  ];

  const identity =
    `${m.team.shortName} gioca ${m.pace >= 101 ? "a ritmo alto" : m.pace <= 95 ? "a ritmo basso" : "a ritmo medio"} ` +
    `(${m.pace.toFixed(1)} possessi), con ${fmtPct(paintShare, 0)} dei punti in area e ${fmtPct(threeVolume, 0)} dei tiri dal perimetro. ` +
    `${transition >= 0.16 ? "La transizione è un'arma reale" : "In contropiede produce poco"} e in difesa ${pressure >= 6 ? "alza molto la pressione" : "concede spazio"}.`;

  return {
    transition,
    paint: paintShare,
    threeVolume,
    ballMovement,
    iso,
    pressure,
    pace: m.pace,
    identity,
    rows,
  };
}

function readAts(summary: Json | null) {
  const out: { teamId: string; wins: number; losses: number; pushes: number }[] = [];
  for (const t of summary?.againstTheSpread ?? []) {
    out.push({
      teamId: String(t?.team?.id ?? ""),
      wins: Number(t?.wins ?? 0),
      losses: Number(t?.losses ?? 0),
      pushes: Number(t?.pushes ?? 0),
    });
  }
  return out;
}

function readLastFive(summary: Json | null, teamId: string) {
  const team = (summary?.lastFiveGames ?? []).find((t: Json) => String(t?.team?.id) === teamId);
  const games: Json[] = team?.games ?? [];
  return games.map((g) => (g?.gameResult === "W" ? "V" : g?.gameResult === "L" ? "P" : "—"));
}

async function getGameAnalysisUncached(eventId: string): Promise<GameAnalysis | null> {
  const summary = await getGameSummary(eventId);
  if (!summary) return null;
  const game = gameFromSummary(summary, eventId);
  if (!game) return null;

  const [standings, homeStats, awayStats, injuries, homeRecent, awayRecent, homeRoster, awayRoster, news, homeForm, awayForm] =
    await Promise.all([
      getStandings(),
      getTeamStats(game.home.id),
      getTeamStats(game.away.id),
      getInjuries(),
      getRecentGame(game.home.id, game.date),
      getRecentGame(game.away.id, game.date),
      getRoster(game.home.id),
      getRoster(game.away.id),
      getNews(12),
      getTeamForm(game.home.id, game.date),
      getTeamForm(game.away.id, game.date),
    ]);

  const home = buildMetrics(teamRefFromGame(game, "home"), homeStats, standings[game.home.id]);
  const away = buildMetrics(teamRefFromGame(game, "away"), awayStats, standings[game.away.id]);

  const teamInjuries = injuries.filter(
    (i) => i.teamId === game.home.id || i.teamId === game.away.id,
  );

  const shareFor = (recent: RecentGame | null, athleteId: string) => {
    if (!recent) return 0;
    const total = recent.teamScore || recent.pbp.points || 1;
    const player = recent.players.find((p) => p.id === athleteId);
    return player ? player.points / total : 0;
  };

  const enriched: Injury[] = teamInjuries.map((i) => ({
    ...i,
    recentShare:
      i.teamId === game.home.id ? shareFor(homeRecent, i.athleteId) : shareFor(awayRecent, i.athleteId),
  })) as Injury[];

  const markets: Market[] = marketsFromSummary(summary);
  const views = markets.map((m) => buildMarket(m)).filter(Boolean) as MarketView[];
  const primary = views[0] ?? null;

  const espnHomeProb = readEspnPredictor(summary, game.home.id);
  const league = leagueFromStandings(standings);
  const newsSignals = buildNewsSignals(news, [game.home, game.away]);
  const newsHome = newsSignals.find((s) => s.teamId === game.home.id)?.adjustment ?? 0;
  const newsAway = newsSignals.find((s) => s.teamId === game.away.id)?.adjustment ?? 0;
  const projection = projectGame(home, away, {
    espnHomeProb,
    injuries: enriched,
    league,
    market: { homeSpread: markets[0]?.spread, total: markets[0]?.total },
    forms: { home: homeForm, away: awayForm },
    news: { home: newsHome, away: newsAway },
  });
  const simulation = buildSimulation({
    gameId: game.id,
    homePts: projection.homePts,
    awayPts: projection.awayPts,
    pace: projection.pace,
  });

  const gameLabel = `${game.away.abbr} @ ${game.home.abbr}`;
  const dataQuality =
    (home.source === "stats" && away.source === "stats" ? 0.35 : 0.1) +
    (home.gp >= 8 && away.gp >= 8 ? 0.25 : 0.05) +
    (homeRecent ? 0.15 : 0) +
    (primary?.hasPrices ? 0.2 : 0.05);

  const allPicks = views.flatMap((view) =>
    buildPicks({
      gameId: game.id,
      gameLabel,
      homeName: game.home.shortName,
      awayName: game.away.shortName,
      homeProb: projection.homeProb,
      margin: projection.margin,
      total: projection.total,
      market: view,
      dataQuality,
      simulation,
    }),
  );

  // line shopping: keep the best price for each bet label
  const byLabel = new Map<string, Pick>();
  for (const p of allPicks) {
    const key = `${p.kind}:${p.label}`;
    const prev = byLabel.get(key);
    if (!prev || p.ev > prev.ev) byLabel.set(key, p);
  }
  const picks = [...byLabel.values()].sort((a, b) => b.ev - a.ev);

  const playerProps = await buildPlayerPerformances({
    games: [game],
    metrics: { [game.home.id]: home, [game.away.id]: away },
    projections: { [game.id]: projection },
    injuries: enriched,
    league,
    limit: 4,
  });

  const contracts = [
    ...homeRoster.map((p) => ({ ...p, teamAbbr: game.home.abbr })),
    ...awayRoster.map((p) => ({ ...p, teamAbbr: game.away.abbr })),
  ]
    .filter((p) => (p.salary ?? 0) > 0)
    .sort((a, b) => (b.salary ?? 0) - (a.salary ?? 0))
    .slice(0, 8);

  return {
    game,
    home,
    away,
    standings,
    projection,
    injuries: enriched,
    homeRecent,
    awayRecent,
    markets,
    primary,
    picks,
    bestPick: topPick(picks),
    playerProps,
    contracts,
    tactical: {
      home: tacticalProfile(home, homeRecent, home.gp),
      away: tacticalProfile(away, awayRecent, away.gp),
    },
    ats: readAts(summary),
    lastFive: [
      { teamId: game.home.id, results: readLastFive(summary, game.home.id) },
      { teamId: game.away.id, results: readLastFive(summary, game.away.id) },
    ],
    highlights: buildHighlights(summary, { limit: 14 }),
    forms: { home: homeForm, away: awayForm },
    newsSignals,
    simulation,
    sourceNote:
      home.source === "stats" && away.source === "stats"
        ? "Rating calcolati da statistiche di squadra EuroLeague della stagione in corso"
        : "Rating stimati da punti fatti/subiti: statistiche avanzate non disponibili",
  };
}

/* ------------------------------------------------------------- slate ----- */

export interface SlateAnalysis {
  games: Game[];
  date: string;
  label: string;
  metrics: Record<string, TeamMetrics>;
  projections: Record<string, Projection>;
  markets: Record<string, MarketView | null>;
  picks: Pick[];
  playerProps: PlayerPerformance[];
  simulations: Record<string, GameSimulation>;
}

/**
 * A full slate analysis runs 10.000 simulations per game plus the props board.
 * Several routes (home, market, picks) need the same result within the same
 * minute, so keep the computed object warm instead of rebuilding it per request.
 */
const SLATE_TTL = 60_000;
const slateCache = new Map<string, { at: number; data: SlateAnalysis }>();

export async function analyzeSlate(
  games: Game[],
  date: string,
  label: string,
): Promise<SlateAnalysis> {
  const cacheKey = `${date}:${games.map((g) => g.id).join(",")}`;
  const cached = slateCache.get(cacheKey);
  if (cached && Date.now() - cached.at < SLATE_TTL) return cached.data;

  const [metrics, injuries, standings, news, forms] = await Promise.all([
    getMetricsMap(games),
    getInjuries(),
    getStandings(),
    getNews(12),
    getFormsForGames(games),
  ]);
  const league: LeagueAverages = leagueFromStandings(standings);
  const projections: Record<string, Projection> = {};
  const markets: Record<string, MarketView | null> = {};
  const simulations: Record<string, GameSimulation> = {};
  const picks: Pick[] = [];

  for (const g of games) {
    const home = metrics[g.home.id];
    const away = metrics[g.away.id];
    if (!home || !away) continue;
    const view = buildMarket(g.odds);
    const newsSignals = buildNewsSignals(news, [g.home, g.away]);
    const newsHome = newsSignals.find((s) => s.teamId === g.home.id)?.adjustment ?? 0;
    const newsAway = newsSignals.find((s) => s.teamId === g.away.id)?.adjustment ?? 0;
    const proj = projectGame(home, away, {
      injuries: injuries.filter((i) => i.teamId === g.home.id || i.teamId === g.away.id),
      league,
      market: { homeSpread: g.odds?.spread, total: g.odds?.total },
      forms: { home: forms[g.home.id], away: forms[g.away.id] },
      news: { home: newsHome, away: newsAway },
    });
    const simulation = buildSimulation({
      gameId: g.id,
      homePts: proj.homePts,
      awayPts: proj.awayPts,
      pace: proj.pace,
    });
    projections[g.id] = proj;
    markets[g.id] = view;
    simulations[g.id] = simulation;
    if (view) {
      const dataQuality =
        (home.source === "stats" && away.source === "stats" ? 0.4 : 0.15) +
        (home.gp >= 8 && away.gp >= 8 ? 0.3 : 0.08) +
        (view.hasPrices ? 0.2 : 0.05);
      picks.push(
        ...buildPicks({
          gameId: g.id,
          gameLabel: `${g.away.abbr} @ ${g.home.abbr}`,
          homeName: g.home.shortName,
          awayName: g.away.shortName,
          homeProb: proj.homeProb,
          margin: proj.margin,
          total: proj.total,
          market: view,
          dataQuality,
          simulation,
        }),
      );
    }
  }

  const playerProps = await buildPlayerPerformances({
    games,
    metrics,
    projections,
    injuries,
    league,
    limit: 6,
  });

  const result: SlateAnalysis = {
    games,
    date,
    label,
    metrics,
    projections,
    markets,
    picks: picks.sort((a, b) => b.ev - a.ev),
    playerProps,
    simulations,
  };
  if (slateCache.size > 4) slateCache.clear();
  slateCache.set(cacheKey, { at: Date.now(), data: result });
  return result;
}

export function explainProjection(a: GameAnalysis): string[] {
  const { projection: p, home, away, game } = a;
  const out: string[] = [];
  out.push(
    `Ritmo atteso ${p.pace} possessi: ${home.team.shortName} viaggia a ${home.pace.toFixed(1)}, ${away.team.shortName} a ${away.pace.toFixed(1)}.`,
  );
  out.push(
    `Efficienza: ${home.team.abbr} ${home.offRtg.toFixed(1)} ORtg / ${home.defRtg.toFixed(1)} DRtg contro ${away.offRtg.toFixed(1)} / ${away.defRtg.toFixed(1)} di ${away.team.abbr}.`,
  );
  out.push(
    `Proiezione: ${game.home.abbr} ${p.homePts.toFixed(1)} - ${p.awayPts.toFixed(1)} ${game.away.abbr} (margine ${p.margin > 0 ? "+" : ""}${p.margin.toFixed(1)}, totale ${p.total.toFixed(1)}).`,
  );
  out.push(
    `Probabilità vittoria interna: ${fmtPct(p.homeProb)} (modello ${fmtPct(p.modelHomeProb)}${typeof p.espnHomeProb === "number" ? `, matchup predictor EuroLeague ${fmtPct(p.espnHomeProb)}` : ""}).`,
  );
  if (p.calibrated) {
    out.push(
      `La proiezione grezza (${p.rawHomePts.toFixed(1)}-${p.rawAwayPts.toFixed(1)}) è ancorata per il ${Math.round(p.anchorWeight * 100)}% alla linea di mercato: su campioni di 5-10 partite il modello non si fida completamente di sé.`,
    );
  }
  return out;
}

/**
 * The dossier is requested twice per page view (metadata + page) and again on
 * reloads. Cache the computed analysis briefly so the second call is free.
 */
const gameAnalysisCache = new Map<string, { at: number; data: GameAnalysis | null }>();

export async function getGameAnalysis(eventId: string): Promise<GameAnalysis | null> {
  const hit = gameAnalysisCache.get(eventId);
  if (hit && Date.now() - hit.at < 60_000) return hit.data;
  const data = await getGameAnalysisUncached(eventId);
  if (gameAnalysisCache.size > 20) gameAnalysisCache.clear();
  gameAnalysisCache.set(eventId, { at: Date.now(), data });
  return data;
}
