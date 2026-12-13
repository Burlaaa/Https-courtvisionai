import { getSlate as euroSlate } from "./euroleague";
import { analyzeSlate as euroAnalyze } from "./game";
import { buildBetBoard } from "./bets";
import { getSlate as nbaSlate } from "@/nba/lib/espn";
import { analyzeSlate as nbaAnalyze } from "@/nba/lib/game";

export type LeagueId = "EuroLeague" | "NBA";

export interface UnifiedRow {
  id: string;
  league: LeagueId;
  href: string;
  gameLabel: string;
  label: string;
  market: string;
  probability: number;
  odds: number;
  /** "equa" = quota del modello, "book" = prezzo di un operatore. */
  oddsKind: "equa" | "book";
  /** Valore rispetto alla quota equa: probabilità × quota − 1. */
  ev: number;
  /** 0-100: 60% probabilità + 40% valore della quota. */
  score: number;
  confidence: number;
  rating: string;
  rationale: string;
  day: string;
}

export interface UnifiedBoard {
  rows: UnifiedRow[];
  generatedAt: number;
  notes: string[];
  counts: { euroLeague: number; nba: number };
}

const TTL = 5 * 60_000;
let cache: { at: number; board: UnifiedBoard } | null = null;

const withinRange = (p: number) => p >= 0.5 && p <= 0.9;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/**
 * Punteggio unico, confrontabile fra le due leghe: la probabilità pesa 60, il
 * valore della quota 40. Il valore è probabilità × quota − 1, cioè quanto il
 * prezzo batte la quota equa; per l'EuroLeague, che non pubblica prezzi, la
 * quota è quella equa e il valore resta zero.
 */
export function scoreOf(probability: number, odds: number): { ev: number; score: number } {
  const ev = probability * odds - 1;
  const value = clamp01(ev);
  return { ev, score: Math.round((0.6 * probability + 0.4 * value) * 1000) / 10 };
}

/**
 * Classifica unica: prende le giocate migliori delle due leghe e le ordina per
 * punteggio, così quote eque e prezzi del book stanno sullo stesso metro.
 */
export async function getUnifiedBoard(): Promise<UnifiedBoard> {
  if (cache && Date.now() - cache.at < TTL) return cache.board;

  const notes: string[] = [];

  const euro = await (async () => {
    try {
      const slate = await euroSlate();
      const analysis = await euroAnalyze(slate.games, slate.date, slate.label);
      const board = buildBetBoard(slate.games, analysis.projections, analysis.simulations, analysis.playerProps);
      const seen = new Set<string>();
      const rows: UnifiedRow[] = board.offers
        .filter((o) => o.market !== "margin" && withinRange(o.probability))
        .sort((a, b) => b.confidence - a.confidence || b.probability - a.probability)
        .filter((o) => {
          const key = `${o.gameId}:${o.market}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .slice(0, 12)
        .map((o) => ({
          id: `el-${o.id}`,
          league: "EuroLeague" as const,
          href: `/game/${o.gameId}`,
          gameLabel: o.gameLabel,
          label: o.label,
          market: o.marketLabel,
          probability: o.probability,
          odds: o.fairOdds,
          oddsKind: "equa" as const,
          ...scoreOf(o.probability, o.fairOdds),
          confidence: o.confidence,
          rating: o.rating,
          rationale: o.rationale,
          day: slate.label,
        }));
      if (rows.length === 0) notes.push("Nessuna giocata EuroLeague disponibile: la lega non ha gare con dati sufficienti.");
      return rows;
    } catch {
      notes.push("EuroLeague non raggiungibile in questo momento.");
      return [];
    }
  })();

  const nba = await (async () => {
    try {
      const slate = await nbaSlate();
      const analysis = await nbaAnalyze(slate.games, slate.date, slate.label);
      const seen = new Set<string>();
      const rows: UnifiedRow[] = analysis.picks
        .filter((p) => withinRange(p.prob) && Number.isFinite(p.decimal) && p.decimal > 1)
        .sort((a, b) => b.confidence - a.confidence || b.ev - a.ev)
        .filter((p) => {
          const key = `${p.gameId}:${p.kind}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .slice(0, 12)
        .map((p) => ({
          id: `nba-${p.gameId}-${p.kind}-${p.label}`,
          league: "NBA" as const,
          href: `/nba/game/${p.gameId}`,
          gameLabel: p.gameLabel,
          label: p.label,
          market: p.kind === "ml" ? "Esito finale" : p.kind === "spread" ? "Handicap" : p.kind === "total" ? "Totale" : "Mercato",
          probability: p.prob,
          odds: p.decimal,
          oddsKind: "book" as const,
          ...scoreOf(p.prob, p.decimal),
          confidence: p.confidence,
          rating: p.rating,
          rationale: p.rationale,
          day: slate.label,
        }));
      if (rows.length === 0) notes.push("Nessuna giocata NBA disponibile: gare assenti o quote non pubblicate dal feed.");
      return rows;
    } catch {
      notes.push("NBA non raggiungibile in questo momento.");
      return [];
    }
  })();

  const rows = [...euro, ...nba].sort((a, b) => b.score - a.score || b.probability - a.probability);

  const board: UnifiedBoard = {
    rows,
    generatedAt: Date.now(),
    notes,
    counts: { euroLeague: euro.length, nba: nba.length },
  };

  cache = { at: Date.now(), board };
  return board;
}
