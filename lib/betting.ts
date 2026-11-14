import { clamp, normalCdf, pct, round } from "./analytics";
import type { Market } from "./euroleague";
import type { GameSimulation } from "./simulation";

/* ------------------------------------------------------------- pricing --- */

export function americanToDecimal(american: number): number {
  if (!Number.isFinite(american) || american === 0) return 1.91;
  return american > 0 ? 1 + american / 100 : 1 + 100 / Math.abs(american);
}

export function decimalToAmerican(dec: number): number {
  if (dec >= 2) return Math.round((dec - 1) * 100);
  return -Math.round(100 / (dec - 1));
}

export function implied(american: number): number {
  return 1 / americanToDecimal(american);
}

/** Two-way no-vig probabilities. */
export function devig(a: number, b: number): [number, number] {
  const qa = implied(a);
  const qb = implied(b);
  const s = qa + qb || 1;
  return [qa / s, qb / s];
}

export function evPct(prob: number, american: number): number {
  return prob * americanToDecimal(american) - 1;
}

export function kelly(prob: number, american: number): number {
  const dec = americanToDecimal(american);
  const b = dec - 1;
  if (b <= 0) return 0;
  return clamp((prob * b - (1 - prob)) / b, 0, 0.25);
}

export function fairAmerican(prob: number): number {
  const p = clamp(prob, 0.01, 0.99);
  return decimalToAmerican(1 / p);
}

/** P(home margin > line) */
export function coverProb(margin: number, line: number, sigma = 11.2): number {
  return 1 - normalCdf((line - margin) / sigma);
}

/** P(total over line) */
export function overProb(projected: number, line: number, sigma = 15.5): number {
  return 1 - normalCdf((line - projected) / sigma);
}

/* --------------------------------------------------------------- market --- */

export interface SideQuote {
  american: number;
  decimal: number;
  implied: number;
  novig?: number;
}

export interface MarketView {
  provider: string;
  /** home-perspective spread: -4.5 means home favored by 4.5 */
  homeSpread?: number;
  total?: number;
  homeSpreadQuote?: SideQuote;
  awaySpreadQuote?: SideQuote;
  overQuote?: SideQuote;
  underQuote?: SideQuote;
  homeML?: SideQuote;
  awayML?: SideQuote;
  homeNovig?: number;
  totalNovig?: number;
  hasPrices: boolean;
}

const STD = -110;

function side(american: number | undefined, novig?: number): SideQuote | undefined {
  if (typeof american !== "number" || !Number.isFinite(american)) return undefined;
  return { american, decimal: americanToDecimal(american), implied: implied(american), novig };
}

export function buildMarket(raw: Market | undefined): MarketView | null {
  if (!raw) return null;
  const homeSpread = raw.spread;
  const total = raw.total;
  const hs = raw.homeSpreadOdds ?? STD;
  const as = raw.awaySpreadOdds ?? STD;
  const ov = raw.overOdds ?? STD;
  const un = raw.underOdds ?? STD;
  const hasPrices =
    typeof raw.homeSpreadOdds === "number" ||
    typeof raw.overOdds === "number" ||
    typeof raw.homeML === "number";

  const [homeNovig, awayNovig] = devig(hs, as);
  const [overNovig] = devig(ov, un);

  return {
    provider: raw.provider ?? "EuroLeague",
    homeSpread,
    total,
    homeSpreadQuote: side(hs, homeNovig),
    awaySpreadQuote: side(as, awayNovig),
    overQuote: side(ov, overNovig),
    underQuote: side(un, 1 - overNovig),
    homeML: side(raw.homeML),
    awayML: side(raw.awayML),
    homeNovig,
    totalNovig: overNovig,
    hasPrices,
  };
}

/* ----------------------------------------------------------------- picks --- */

export type MarketKind = "spread" | "total" | "ml";
export type Rating = "Forte" | "Solido" | "Limite";

export interface Pick {
  gameId: string;
  gameLabel: string;
  provider: string;
  kind: MarketKind;
  label: string;
  line?: number;
  american: number;
  decimal: number;
  prob: number;
  implied: number;
  edge: number;
  ev: number;
  kelly: number;
  stake: number;
  confidence: number;
  rating: Rating;
  rationale: string;
  simulated?: boolean;
  simulationIterations?: number;
}

export interface PickContext {
  gameId: string;
  gameLabel: string;
  homeName: string;
  awayName: string;
  homeProb: number;
  margin: number;
  total: number;
  market: MarketView;
  spreadSigma?: number;
  totalSigma?: number;
  dataQuality?: number; // 0..1
  simulation?: GameSimulation;
}

const pctLabel = (n: number) => `${(n * 100).toFixed(1)}%`;

export function buildPicks(ctx: PickContext): Pick[] {
  const { market } = ctx;
  const picks: Pick[] = [];
  const sigma = ctx.spreadSigma ?? 11.2;
  const tSigma = ctx.totalSigma ?? 15.5;
  const quality = ctx.dataQuality ?? 0.7;
  const simulated = Boolean(ctx.simulation);
  const simLabel = ctx.simulation
    ? `su ${ctx.simulation.iterations.toLocaleString("it-IT")} simulazioni`
    : "secondo il modello";

  const push = (
    p: Omit<Pick, "confidence" | "rating" | "stake" | "kelly" | "ev" | "decimal" | "provider" | "edge"> & {
      american: number;
    },
  ) => {
    const decimal = americanToDecimal(p.american);
    const ev = p.prob * decimal - 1;
    const k = kelly(p.prob, p.american);
    const edge = p.prob - p.implied;
    // only surface a bet when the edge survives an explicit margin of error
    if (ev < 0.03 || edge < 0.02) return;
    const confidence = Math.round(
      clamp(36 + Math.abs(edge) * 300 + quality * 15 + (p.kind === "ml" ? -3 : 3), 20, 95),
    );
    const rating: Rating = confidence >= 70 && ev >= 0.07 ? "Forte" : ev >= 0.045 ? "Solido" : "Limite";
    picks.push({
      ...p,
      provider: market.provider,
      decimal,
      ev,
      kelly: k,
      stake: Math.round(Math.min(3, k * 0.2 * 100) * 10) / 10,
      edge,
      confidence,
      rating,
      simulated,
      simulationIterations: ctx.simulation?.iterations,
    });
  };

  const homeSpreadLine = market.homeSpread;
  if (typeof homeSpreadLine === "number" && market.homeSpreadQuote && market.awaySpreadQuote) {
    const homeCover = ctx.simulation
      ? ctx.simulation.homeCover(homeSpreadLine)
      : coverProb(ctx.margin, -homeSpreadLine, sigma);
    const awayCover = ctx.simulation
      ? ctx.simulation.awayCover(homeSpreadLine)
      : 1 - homeCover;
    const homeSide = market.homeSpreadQuote;
    const awaySide = market.awaySpreadQuote;
    if (homeCover - (homeSide.novig ?? homeSide.implied) > 0.015) {
      push({
        gameId: ctx.gameId,
        gameLabel: ctx.gameLabel,
        kind: "spread",
        label: `${ctx.homeName} ${homeSpreadLine > 0 ? "+" : ""}${homeSpreadLine}`,
        line: homeSpreadLine,
        american: homeSide.american,
        prob: homeCover,
        implied: homeSide.novig ?? homeSide.implied,
        rationale: `Margine proiettato ${ctx.margin > 0 ? "+" : ""}${ctx.margin} per ${ctx.homeName}: copre la linea nel ${pctLabel(homeCover)} dei casi ${simLabel}.`,
      });
    }
    if (awayCover - (awaySide.novig ?? awaySide.implied) > 0.015) {
      push({
        gameId: ctx.gameId,
        gameLabel: ctx.gameLabel,
        kind: "spread",
        label: `${ctx.awayName} +${Math.abs(homeSpreadLine)}`,
        line: -homeSpreadLine,
        american: awaySide.american,
        prob: awayCover,
        implied: awaySide.novig ?? awaySide.implied,
        rationale: `Margine proiettato ${ctx.margin > 0 ? "+" : ""}${ctx.margin} per ${ctx.homeName}: ${ctx.awayName} resta coperta nel ${pctLabel(awayCover)} dei casi ${simLabel}.`,
      });
    }
  }

  if (typeof market.total === "number" && market.overQuote && market.underQuote) {
    const over = ctx.simulation
      ? ctx.simulation.over(market.total)
      : overProb(ctx.total, market.total, tSigma);
    const under = ctx.simulation ? ctx.simulation.under(market.total) : 1 - over;
    if (over - (market.overQuote.novig ?? market.overQuote.implied) > 0.015) {
      push({
        gameId: ctx.gameId,
        gameLabel: ctx.gameLabel,
        kind: "total",
        label: `Over ${market.total}`,
        line: market.total,
        american: market.overQuote.american,
        prob: over,
        implied: market.overQuote.novig ?? market.overQuote.implied,
        rationale: `Totale proiettato ${ctx.total} punti contro una linea di ${market.total}: il modello stima ${pctLabel(over)} di probabilità Over ${simLabel}.`,
      });
    }
    if (under - (market.underQuote.novig ?? market.underQuote.implied) > 0.015) {
      push({
        gameId: ctx.gameId,
        gameLabel: ctx.gameLabel,
        kind: "total",
        label: `Under ${market.total}`,
        line: market.total,
        american: market.underQuote.american,
        prob: under,
        implied: market.underQuote.novig ?? market.underQuote.implied,
        rationale: `Totale proiettato ${ctx.total} punti contro una linea di ${market.total}: il modello stima ${pctLabel(under)} di probabilità Under ${simLabel}.`,
      });
    }
  }

  if (market.homeML && market.awayML) {
    const [homeFair] = devig(market.homeML.american, market.awayML.american);
    const homeWinProb = ctx.simulation?.homeWinProb ?? ctx.homeProb;
    if (homeWinProb - homeFair > 0.02) {
      push({
        gameId: ctx.gameId,
        gameLabel: ctx.gameLabel,
        kind: "ml",
        label: `${ctx.homeName} vince`,
        american: market.homeML.american,
        prob: homeWinProb,
        implied: homeFair,
        rationale: `Probabilità di vittoria interna ${pctLabel(homeWinProb)} contro il ${pctLabel(homeFair)} implicito nel mercato ${simLabel}.`,
      });
    }
    if (1 - homeWinProb - (1 - homeFair) > 0.02) {
      push({
        gameId: ctx.gameId,
        gameLabel: ctx.gameLabel,
        kind: "ml",
        label: `${ctx.awayName} vince`,
        american: market.awayML.american,
        prob: 1 - homeWinProb,
        implied: 1 - homeFair,
        rationale: `Probabilità di vittoria esterna ${pctLabel(1 - homeWinProb)} contro il ${pctLabel(1 - homeFair)} implicito nel mercato ${simLabel}.`,
      });
    }
  }

  return picks.sort((a, b) => b.ev - a.ev);
}

export function topPick(picks: Pick[]): Pick | undefined {
  return picks.find((p) => p.ev >= 0.03);
}

export const stakeLabel = (p: Pick) => (p.stake > 0 ? `${p.stake.toFixed(1)}% bankroll` : "no bet");

export const impliedLabel = (q?: SideQuote) => (q ? `${(q.implied * 100).toFixed(1)}%` : "—");

export const marketSummary = (m: MarketView | null) =>
  m ? `${m.provider} · ${typeof m.homeSpread === "number" ? `${m.homeSpread > 0 ? "+" : ""}${m.homeSpread}` : "n/d"} · ${m.total ?? "n/d"}` : "quote non disponibili";

export const kellyPct = (p: Pick) => round(pct(p.kelly, 1) * 100, 1);
