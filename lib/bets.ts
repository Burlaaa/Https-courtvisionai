import { clamp, round, type Projection } from "./analytics";
import type { Game } from "./euroleague";
import type { PlayerPerformance } from "./player-props";
import type { GameSimulation } from "./simulation";

/**
 * Full pre-match board built only from the model's Monte Carlo simulation.
 *
 * EuroLeague does not publish prices, so every offer carries:
 * - the model probability of the outcome;
 * - the fair decimal odds (1 / probability), i.e. the break-even price;
 * - a confidence score that describes how far the estimate is from a coin flip,
 *   NOT a claim of profitability against a bookmaker.
 */

export type BetMarket = "ml" | "total" | "spread" | "margin" | "prop";

export interface BetOffer {
  id: string;
  gameId: string;
  gameLabel: string;
  market: BetMarket;
  marketLabel: string;
  label: string;
  line?: number;
  probability: number;
  fairOdds: number;
  confidence: number;
  rating: "Forte" | "Solido" | "Limite";
  rationale: string;
  playerId?: string;
}

export interface BetBoard {
  offers: BetOffer[];
  best: BetOffer[];
  byGame: { game: Game; offers: BetOffer[] }[];
  totalProps: number;
}

export const MARKET_LABELS: Record<BetMarket, string> = {
  ml: "Esito finale",
  total: "Totale punti",
  spread: "Handicap",
  margin: "Scarto vittoria",
  prop: "Giocatori",
};

const pct = (p: number) => `${(p * 100).toFixed(1)}%`;

const price = (p: number) => round(1 / clamp(p, 0.02, 0.98), 2);

function confidenceOf(probability: number, market: BetMarket): number {
  const base = market === "margin" ? 30 : market === "ml" ? 50 : 52;
  const slope = market === "prop" ? 120 : market === "ml" ? 130 : 165;
  return Math.round(clamp(base + (probability - 0.5) * slope, 5, 96));
}

function ratingOf(confidence: number): BetOffer["rating"] {
  return confidence >= 75 ? "Forte" : confidence >= 62 ? "Solido" : "Limite";
}

/** Spread ladder in half points, home perspective. */
const SPREAD_LADDER = [-12.5, -10.5, -8.5, -6.5, -4.5, -2.5, -0.5, 1.5, 3.5, 5.5, 7.5, 9.5];

const signed = (n: number) => `${n > 0 ? "+" : ""}${n}`;

export function buildBetBoard(
  games: Game[],
  projections: Record<string, Projection>,
  simulations: Record<string, GameSimulation>,
  playerProps: PlayerPerformance[],
): BetBoard {
  const offers: BetOffer[] = [];

  for (const game of games) {
    const sim = simulations[game.id];
    const projection = projections[game.id];
    if (!sim || !projection) continue;

    const gameLabel = `${game.away.abbr} @ ${game.home.abbr}`;
    const base = { gameId: game.id, gameLabel };

    /* ------------------------------------------------------------ moneyline */
    const push = (
      offer: Omit<BetOffer, "fairOdds" | "confidence" | "rating" | "marketLabel"> & { market: BetMarket },
    ) => {
      const fairOdds = price(offer.probability);
      const confidence = confidenceOf(offer.probability, offer.market);
      offers.push({
        ...offer,
        marketLabel: MARKET_LABELS[offer.market],
        fairOdds,
        confidence,
        rating: ratingOf(confidence),
      });
    };

    for (const side of ["home", "away"] as const) {
      const probability = side === "home" ? sim.homeWinProb : sim.awayWinProb;
      const team = side === "home" ? game.home : game.away;
      push({
        ...base,
        id: `${game.id}-ml-${side}`,
        market: "ml",
        label: `${team.shortName} vince`,
        probability,
        rationale: `${pct(probability)} di probabilità di vittoria per ${team.shortName} su ${sim.iterations.toLocaleString("it-IT")} simulazioni; quota equa ${price(probability).toFixed(2)}.`,
      });
    }

    /* -------------------------------------------------------------- totals */
    const totalBase = Math.round(sim.meanTotal);
    const totalLines = [...new Set([totalBase - 4.5, totalBase - 0.5, totalBase + 3.5])];
    for (const line of totalLines) {
      const over = sim.over(line);
      const under = sim.under(line);
      push({
        ...base,
        id: `${game.id}-total-over-${line}`,
        market: "total",
        label: `Over ${line}`,
        line,
        probability: over,
        rationale: `Totale proiettato ${projection.total.toFixed(1)}: ${pct(over)} di probabilità che la partita superi ${line} punti.`,
      });
      push({
        ...base,
        id: `${game.id}-total-under-${line}`,
        market: "total",
        label: `Under ${line}`,
        line,
        probability: under,
        rationale: `Totale proiettato ${projection.total.toFixed(1)}: ${pct(under)} di probabilità che la partita resti sotto ${line} punti.`,
      });
    }

    /* --------------------------------------------------------------- spread */
    const spreadLines = SPREAD_LADDER.filter((line) => Math.abs(line + projection.margin) <= 5).slice(0, 4);
    for (const line of spreadLines) {
      const homeCover = sim.homeCover(line);
      const awayCover = 1 - homeCover;
      push({
        ...base,
        id: `${game.id}-spread-home-${line}`,
        market: "spread",
        label: `${game.home.shortName} ${signed(line)}`,
        line,
        probability: homeCover,
        rationale: `Margine proiettato ${signed(round(projection.margin, 1))} per ${game.home.shortName}: con handicap ${signed(line)} copre nel ${pct(homeCover)} delle simulazioni.`,
      });
      push({
        ...base,
        id: `${game.id}-spread-away-${-line}`,
        market: "spread",
        label: `${game.away.shortName} ${signed(-line)}`,
        line: -line,
        probability: awayCover,
        rationale: `Margine proiettato ${signed(round(projection.margin, 1))} per ${game.home.shortName}: con handicap ${signed(-line)} ${game.away.shortName} copre nel ${pct(awayCover)} delle simulazioni.`,
      });
    }

    /* ---------------------------------------------------------- margin band */
    const bands: { label: string; lo: number; hi: number }[] = [
      { label: "1-5", lo: 0.5, hi: 5.5 },
      { label: "6-10", lo: 5.5, hi: 10.5 },
      { label: "11-15", lo: 10.5, hi: 15.5 },
      { label: "16+", lo: 15.5, hi: 200 },
    ];
    for (const band of bands) {
      const homeProb = sim.marginBetween(band.lo, band.hi);
      const awayProb = sim.marginBetween(-band.hi, -band.lo);
      push({
        ...base,
        id: `${game.id}-margin-home-${band.label}`,
        market: "margin",
        label: `${game.home.shortName} vince di ${band.label}`,
        probability: homeProb,
        rationale: `${pct(homeProb)} delle simulazioni assegna a ${game.home.shortName} un margine tra ${band.label === "16+" ? "16" : band.label.replace("-", " e ")} punti.`,
      });
      push({
        ...base,
        id: `${game.id}-margin-away-${band.label}`,
        market: "margin",
        label: `${game.away.shortName} vince di ${band.label}`,
        probability: awayProb,
        rationale: `${pct(awayProb)} delle simulazioni assegna a ${game.away.shortName} un margine tra ${band.label === "16+" ? "16" : band.label.replace("-", " e ")} punti.`,
      });
    }
  }

  /* ------------------------------------------------------------------ props */
  for (const prop of playerProps) {
    const confidence = confidenceOf(prop.probability, "prop");
    offers.push({
      id: `${prop.gameId}-prop-${prop.playerId}-${prop.metric}`,
      gameId: prop.gameId,
      gameLabel: prop.gameLabel,
      market: "prop",
      marketLabel: MARKET_LABELS.prop,
      label: `${prop.playerName} ${prop.lineLabel}`,
      probability: prop.probability,
      fairOdds: prop.fairOdds,
      confidence,
      rating: ratingOf(confidence),
      rationale: prop.rationale,
      playerId: prop.playerId,
    });
  }

  const byGame = games
    .map((game) => ({ game, offers: offers.filter((o) => o.gameId === game.id) }))
    .filter((entry) => entry.offers.length > 0);

  // The board is ranked by model conviction, never by an invented market edge.
  const seen = new Set<string>();
  const best = offers
    .filter((o) => o.market !== "margin" && o.probability >= 0.55 && o.probability <= 0.88)
    .sort((a, b) => b.confidence - a.confidence || b.probability - a.probability)
    .filter((o) => {
      const key = `${o.gameId}:${o.market}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);

  return { offers, best, byGame, totalProps: playerProps.length };
}
