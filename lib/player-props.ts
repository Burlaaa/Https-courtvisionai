import { clamp, normalCdf, round, type LeagueAverages, type Projection, type TeamMetrics } from "./analytics";
import { getStatLeaders, type Game, type Injury, type StatLeader } from "./euroleague";
import { fmtPct } from "./format";

/**
 * Player props are model estimates, not book prices.
 *
 * EuroLeague exposes season averages but no player-prop odds. We therefore publish:
 * - the model probability of clearing a conservative line;
 * - the fair decimal odds (1 / probability);
 * - the minimum decimal price needed for a 3% expected value.
 *
 * A real book quote above that minimum is the only case in which the prop has
 * value. The UI must never present the fair price as if it were a book quote.
 */

export type PropMetric = "points" | "rebounds" | "assists" | "pra";
export type PropRating = "Forte" | "Solido";

export interface PlayerPerformance {
  gameId: string;
  gameLabel: string;
  playerId: string;
  playerName: string;
  headshot?: string;
  teamAbbr: string;
  teamName?: string;
  opponentAbbr: string;
  metric: PropMetric;
  metricLabel: string;
  line: number;
  lineLabel: string;
  expected: number;
  recommendation: string;
  sigma: number;
  probability: number;
  fairOdds: number;
  minOdds: number;
  edgeTarget: number;
  rating: PropRating;
  sample: number;
  rationale: string;
}

export interface PlayerPropInput {
  games: Game[];
  metrics: Record<string, TeamMetrics>;
  projections: Record<string, Projection>;
  injuries: Injury[];
  league: LeagueAverages;
  /** Maximum number of props returned. */
  limit?: number;
}

const MIN_PROBABILITY = 0.75;
// A 95% line is “safe” but usually priced around 1.05, where a book margin
// erases any edge. Keep the line within one standard deviation of the mean.
const MAX_PROBABILITY = 0.84;
const EDGE_TARGET = 0.03;
const MIN_SAMPLE = 5;

const METRIC_LABEL: Record<PropMetric, string> = {
  points: "Punti",
  rebounds: "Rimbalzi",
  assists: "Assist",
  pra: "PRA",
};

const METRIC_UNIT: Record<PropMetric, string> = {
  points: "punti",
  rebounds: "rimbalzi",
  assists: "assist",
  pra: "PRA",
};

/** Standard half-point prop lines. The +0.5 makes the “20+” label unambiguous. */
const LINES: Record<PropMetric, number[]> = {
  points: [9.5, 14.5, 19.5, 24.5, 29.5, 34.5],
  rebounds: [2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 9.5, 10.5, 11.5, 12.5],
  assists: [1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 9.5, 10.5],
  pra: [14.5, 19.5, 24.5, 29.5, 34.5, 39.5, 44.5, 49.5, 54.5],
};

const METRICS: PropMetric[] = ["points", "rebounds", "assists", "pra"];

const byProbability = (a: PlayerPerformance, b: PlayerPerformance) => {
  const rank = (r: PropRating) => (r === "Forte" ? 0 : 1);
  return rank(a.rating) - rank(b.rating) || b.probability - a.probability || b.expected - a.expected;
};

/**
 * The leaderboard endpoint returns the same qualified player with all stat
 * categories. Merging the three queries adds big men and playmakers who are not
 * in the top 50 scorers, without double-counting anyone.
 */
async function fetchLeaderBoard(): Promise<StatLeader[]> {
  const [scorers, rebounders, passers] = await Promise.all([
    getStatLeaders("offensive.avgPoints", 50),
    getStatLeaders("general.avgRebounds", 50),
    getStatLeaders("offensive.avgAssists", 50),
  ]);

  const merged = new Map<string, StatLeader>();
  for (const row of [...scorers, ...rebounders, ...passers]) {
    const previous = merged.get(row.id);
    if (!previous) {
      merged.set(row.id, row);
      continue;
    }
    merged.set(row.id, {
      ...previous,
      ...row,
      gp: Math.max(previous.gp, row.gp),
      ppg: Math.max(previous.ppg, row.ppg),
      rpg: Math.max(previous.rpg, row.rpg),
      apg: Math.max(previous.apg, row.apg),
      spg: Math.max(previous.spg, row.spg),
      bpg: Math.max(previous.bpg, row.bpg),
    });
  }
  return [...merged.values()];
}

function matchedGame(player: StatLeader, games: Game[]): Game | null {
  for (const game of games) {
    if (player.teamAbbr === game.home.abbr || player.teamAbbr === game.away.abbr) return game;
  }
  return null;
}

function adjustedAverage(
  average: number,
  opponent: TeamMetrics,
  league: LeagueAverages,
  projection: Projection,
): number {
  if (!Number.isFinite(average) || average <= 0) return 0;
  // Points allowed per game is directly comparable to the league's scoring level.
  const defenseFactor = clamp((opponent.pa / Math.max(league.def, 1) - 1) * 0.5, -0.08, 0.08);
  const paceFactor = clamp((projection.pace / Math.max(league.pace, 1) - 1) * 0.4, -0.05, 0.05);
  return average * (1 + defenseFactor) * (1 + paceFactor);
}

function bestSafeLine(metric: PropMetric, expected: number, sigma: number) {
  let best: { line: number; probability: number } | null = null;
  for (const line of LINES[metric]) {
    const probability = clamp(1 - normalCdf((line - expected) / sigma), 0, 0.96);
    if (probability < MIN_PROBABILITY || probability > MAX_PROBABILITY) continue;
    if (!best || line > best.line) best = { line, probability };
  }
  return best;
}

function propHeadline(line: number, metric: PropMetric): string {
  return `${line + 0.5}+ ${METRIC_UNIT[metric]}`;
}

export async function buildPlayerPerformances(input: PlayerPropInput): Promise<PlayerPerformance[]> {
  const { games, metrics, projections, injuries, league, limit = 6 } = input;
  if (!games.length) return [];

  const leaders = await fetchLeaderBoard();
  if (!leaders.length) return [];

  const unavailable = new Set(
    injuries
      .filter((injury) =>
        /out|suspension|doubtful|questionable|day-to-day|game-time|gtd/i.test(injury.status),
      )
      .map((injury) => injury.athleteId),
  );

  const byGame = new Map<string, PlayerPerformance[]>();

  for (const player of leaders) {
    if (!player.id || !player.teamAbbr || player.gp < MIN_SAMPLE || unavailable.has(player.id)) continue;

    const game = matchedGame(player, games);
    // The model is pre-game only: a season-average projection is not a live model.
    if (!game || game.status.state !== "pre") continue;
    const projection = projections[game.id];
    const teamMetrics = metrics[player.teamAbbr === game.home.abbr ? game.home.id : game.away.id];
    const opponentMetrics = player.teamAbbr === game.home.abbr ? metrics[game.away.id] : metrics[game.home.id];
    if (!projection || !teamMetrics || !opponentMetrics) continue;

    const points = adjustedAverage(player.ppg, opponentMetrics, league, projection);
    const rebounds = adjustedAverage(player.rpg, opponentMetrics, league, projection);
    const assists = adjustedAverage(player.apg, opponentMetrics, league, projection);
    const expectedByMetric: Record<PropMetric, number> = {
      points,
      rebounds,
      assists,
      pra: points + rebounds + assists,
    };
    const sigmaByMetric: Record<PropMetric, number> = {
      points: Math.max(5.4, points * 0.3),
      rebounds: Math.max(2.1, rebounds * 0.36),
      assists: Math.max(1.7, assists * 0.38),
      pra: Math.hypot(
        Math.max(5.4, points * 0.3),
        Math.max(2.1, rebounds * 0.36),
        Math.max(1.7, assists * 0.38),
      ),
    };

    const candidates: PlayerPerformance[] = [];

    for (const metric of METRICS) {
      const expected = expectedByMetric[metric];
      const sigma = sigmaByMetric[metric];
      if (!Number.isFinite(expected) || expected <= 0) continue;

      const picked = bestSafeLine(metric, expected, sigma);
      if (!picked) continue;

      const probability = round(picked.probability, 4);
      const fairOdds = round(1 / probability, 2);
      const minOdds = round((1 + EDGE_TARGET) / probability, 2);
      const rating: PropRating = probability >= 0.8 && player.gp >= 6 ? "Forte" : "Solido";
      const metricText = METRIC_UNIT[metric];
      const recommendation =
        `Sì, se il book offre almeno ${minOdds.toFixed(2)}. Sotto quella quota il prezzo non copre il rischio secondo il modello.` +
        (rating === "Forte"
          ? " La linea è nella fascia alta di sicurezza."
          : " La linea è solida, ma il prezzo deve rispettare la soglia.");
      const defenseGap = opponentMetrics.pa - league.def;
      const defenseText =
        defenseGap > 0.5
          ? `concede ${opponentMetrics.pa.toFixed(1)} punti a gara, sopra la media di lega (${league.def.toFixed(1)})`
          : defenseGap < -0.5
            ? `concede ${opponentMetrics.pa.toFixed(1)} punti a gara, sotto la media di lega (${league.def.toFixed(1)})`
            : `concede ${opponentMetrics.pa.toFixed(1)} punti a gara, in linea con la media di lega (${league.def.toFixed(1)})`;

      candidates.push({
        gameId: game.id,
        gameLabel: `${game.away.abbr} @ ${game.home.abbr}`,
        playerId: player.id,
        playerName: player.name,
        headshot: player.headshot,
        teamAbbr: player.teamAbbr,
        teamName: player.teamName,
        opponentAbbr: player.teamAbbr === game.home.abbr ? game.away.abbr : game.home.abbr,
        metric,
        metricLabel: METRIC_LABEL[metric],
        line: picked.line,
        lineLabel: propHeadline(picked.line, metric),
        expected: round(expected, 1),
        recommendation,
        sigma: round(sigma, 1),
        probability,
        fairOdds,
        minOdds,
        edgeTarget: EDGE_TARGET,
        rating,
        sample: player.gp,
        rationale:
          `${expected.toFixed(1)} ${metricText} di media in ${player.gp} gare; ${opponentMetrics.team.abbr} ${defenseText}. ` +
          `Con il ritmo atteso (${projection.pace.toFixed(1)} possessi), il modello stima ${fmtPct(probability, 1)} ` +
          `di probabilità di superare ${picked.line.toFixed(1)}.`,
      });
    }

    // One prop per player keeps the board focused on the strongest and safest line.
    const best = candidates.sort(byProbability)[0];
    if (!best) continue;
    const list = byGame.get(game.id) ?? [];
    list.push(best);
    byGame.set(game.id, list);
  }

  // For a full slate, cap each game at two props so one high-pace game cannot
  // dominate the board. A single-game page can show the whole game selection.
  const perGameCap = games.length === 1 ? limit : 2;
  const selected: PlayerPerformance[] = [];
  for (const list of byGame.values()) {
    selected.push(...list.sort(byProbability).slice(0, perGameCap));
  }

  return selected.sort(byProbability).slice(0, limit);
}

