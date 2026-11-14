import type { StatLeader } from "./euroleague";

/**
 * The analyst always builds a small, explicit plan before touching data.
 * Keeping this deterministic makes acronyms and Italian synonyms testable,
 * instead of relying on a growing list of substring checks in the route.
 */

export type StatMetric =
  | "pts"
  | "reb"
  | "ast"
  | "stl"
  | "blk"
  | "fgPct"
  | "tpPct"
  | "ftPct"
  | "min";

type LeaderField = keyof Pick<StatLeader, "ppg" | "rpg" | "apg" | "spg" | "bpg">;

export interface StatSpec {
  key: StatMetric;
  label: string;
  short: string;
  leaderSort?: string;
  leaderField?: LeaderField;
  percent?: boolean;
}

export const STAT_SPECS: Record<StatMetric, StatSpec> = {
  pts: {
    key: "pts",
    label: "punti per partita",
    short: "PPG",
    leaderSort: "offensive.avgPoints",
    leaderField: "ppg",
  },
  reb: {
    key: "reb",
    label: "rimbalzi per partita",
    short: "RPG",
    leaderSort: "general.avgRebounds",
    leaderField: "rpg",
  },
  ast: {
    key: "ast",
    label: "assist per partita",
    short: "APG",
    leaderSort: "offensive.avgAssists",
    leaderField: "apg",
  },
  stl: {
    key: "stl",
    label: "rubate per partita",
    short: "SPG",
    leaderSort: "defensive.avgSteals",
    leaderField: "spg",
  },
  blk: {
    key: "blk",
    label: "stoppate per partita",
    short: "BPG",
    leaderSort: "defensive.avgBlocks",
    leaderField: "bpg",
  },
  fgPct: { key: "fgPct", label: "percentuale dal campo", short: "FG%", percent: true },
  tpPct: { key: "tpPct", label: "percentuale da tre", short: "3P%", percent: true },
  ftPct: { key: "ftPct", label: "percentuale ai liberi", short: "FT%", percent: true },
  min: { key: "min", label: "minuti per partita", short: "MIN" },
};

export const LEADER_METRICS = (Object.values(STAT_SPECS) as StatSpec[]).filter(
  (spec): spec is StatSpec & { leaderSort: string; leaderField: LeaderField } =>
    Boolean(spec.leaderSort && spec.leaderField),
);

export type PlannedIntent =
  | "auto"
  | "player"
  | "compare"
  | "leaders"
  | "league"
  | "news"
  | "web"
  | "slate";

export interface QuestionPlan {
  intent: PlannedIntent;
  metric: StatMetric | null;
  metrics: StatMetric[];
  wantsLeader: boolean;
  wantsRank: boolean;
  rankPosition: number | null;
  wantsNews: boolean;
  wantsWeb: boolean;
  wantsCompare: boolean;
  period: "season" | "last5" | "lastGame" | "career";
  hasProperName: boolean;
  question: string;
}

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[’']/g, " ")
    .replace(/[^\p{L}\p{N}%]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const STAT_PATTERNS: Array<[StatMetric, RegExp]> = [
  ["ast", /\b(apg|assist|assists|assistenze?|passaggi|passaggio decisivo)\b/],
  ["reb", /\b(rpg|rebound|rebounds|rimbalz\w*)\b/],
  ["tpPct", /(3p%|3pt%|percentuale da 3|percentuale da tre|percentuale 3|da 3 punti|da tre punti)/],
  ["fgPct", /(fg%|field goal|percentuale dal campo)/],
  ["ftPct", /(ft%|free throw|tiri liberi)/],
  ["pts", /\b(ppg|pts|points|punti|segnat\w*|marcator\w*|realizzator\w*)\b/],
  ["stl", /\b(spg|steal|steals|rubat\w*)\b/],
  ["blk", /\b(bpg|block|blocks|stoppat\w*)\b/],
  ["min", /\b(mpg|minuti|minuto)\b/],
];

/** All metrics mentioned, ordered by where they appear in the question. */
export function metricsFromQuestion(question: string): StatMetric[] {
  const q = normalizeText(question);
  const hits: Array<{ metric: StatMetric; at: number }> = [];
  for (const [metric, pattern] of STAT_PATTERNS) {
    const match = q.match(pattern);
    if (match && typeof match.index === "number") hits.push({ metric, at: match.index });
  }
  return hits.sort((a, b) => a.at - b.at).map((hit) => hit.metric);
}

export function metricFromQuestion(question: string): StatMetric | null {
  return metricsFromQuestion(question)[0] ?? null;
}

export function statLeaderSort(metric: StatMetric | null | undefined): string | null {
  if (!metric) return null;
  return STAT_SPECS[metric].leaderSort ?? null;
}

const LEADER_RE =
  /\b(guida|guidano|comanda|comandano|leader|capoclassifica|primo|prima|miglior\w*|top|classifica|in testa|piu|record)\b/;
const LEAGUE_RE =
  /\b(lega|nba|classifica|performance|percentile|difesa|difensiv\w*|attacco|offensiv\w*|ritmo|pace|fortuna|sfortun\w*|migliori squadre|peggiori squadre)\b/;
const PLAYER_LEADER_RE = /\b(giocator\w*|marcator\w*|realizzator\w*|assist|rimbalz\w*|stoppat\w*|rubat\w*|punti|apg|ppg|rpg|spg|bpg)\b/;
const NEWS_RE = /\b(notizie|notizia|news|ultim ora|headline|aggiornamenti|aggiornamento|cosa e successo)\b/;
const WEB_RE =
  /\b(rete|web|online|google|cerca|cercare|verifica|verificare|conferma|confermare|si dice|si parla|rumor|trade|scambio|firma|firmato|sospes\w*|record storico|storia|chi ha vinto|quando ha|dove ha)\b/;
const COMPARE_RE = /\b(confronta|confrontare|paragona|paragonare|meglio tra|chi e meglio|testa a testa|versus)\b/;
const MARKET_RE =
  /\b(bet|bets|scommess\w*|quote|quota|value|spread|totale|totali|over|under|moneyline|pronostico|pronostici|mercato)\b/;

const PROPER_NAME_RE =
  /\b[A-Z][\p{L}'-]{2,}(?:\s+[A-Z][\p{L}'-]{1,}(?:\s+(?:Jr\.?|Sr\.?|II|III|IV))?){1,3}\b/u;

const NAME_PREFIXES = new Set([
  "confronta",
  "confrontare",
  "paragona",
  "paragonare",
  "analizza",
  "analizzare",
  "cerca",
  "cercare",
  "trova",
  "trovare",
  "dimmi",
  "spiega",
  "spiegami",
  "mostra",
  "calcola",
  "valuta",
  "notizie",
  "news",
]);

/** Capitalised name candidates, e.g. "Trae Young" or "Luka Doncic". */
export function properNames(value: string): string[] {
  const candidates = [...value.matchAll(new RegExp(PROPER_NAME_RE.source, "gu"))]
    .map((match) => {
      const parts = match[0].split(/\s+/);
      while (parts.length > 1 && NAME_PREFIXES.has(parts[0].toLowerCase())) parts.shift();
      return parts.join(" ");
    })
    .filter((name) => name.split(/\s+/).length >= 2);
  return [...new Set(candidates)];
}

export function hasProperName(value: string): boolean {
  return PROPER_NAME_RE.test(value);
}

export function planQuestion(questionRaw: string): QuestionPlan {
  const question = questionRaw.trim();
  const q = normalizeText(question);
  const metrics = metricsFromQuestion(question);
  const metric = metrics[0] ?? null;
  const properName = hasProperName(question);
  const wantsLeader = LEADER_RE.test(q);
  const wantsNews = NEWS_RE.test(q);
  const wantsWeb = wantsNews || WEB_RE.test(q);
  const wantsCompare = COMPARE_RE.test(q);
  const leagueCue = LEAGUE_RE.test(q);
  const playerLeaderCue = PLAYER_LEADER_RE.test(q);
  const marketCue = MARKET_RE.test(q);

  let intent: PlannedIntent = "auto";
  if (wantsCompare) intent = "compare";
  else if (wantsNews) intent = "news";
  else if (wantsWeb && !wantsLeader) intent = "web";
  else if (wantsLeader && metric && !properName) intent = "leaders";
  else if (wantsLeader && !metric && playerLeaderCue && !properName) intent = "leaders";
  else if (leagueCue && !properName) intent = "league";
  else if (marketCue && !properName) intent = "slate";
  else if (metric && properName) intent = "player";
  else if (properName) intent = "player";

  const period: QuestionPlan["period"] = /\b(carriera|career)\b/.test(q)
    ? "career"
    : /\b(ultima partita|ultima gara|ieri|stanotte|last game)\b/.test(q)
      ? "lastGame"
      : /\b(ultime 5|ultime cinque|5 partite|cinque partite|last 5)\b/.test(q)
        ? "last5"
        : "season";

  const rankMatch = q.match(/\b(primo|prima|secondo|seconda|terzo|terza|quarto|quarta)\b/);
  const rankPosition = rankMatch
    ? ({
        primo: 1,
        prima: 1,
        secondo: 2,
        seconda: 2,
        terzo: 3,
        terza: 3,
        quarto: 4,
        quarta: 4,
      }[rankMatch[1]] ?? null)
    : null;

  return {
    intent,
    metric,
    metrics,
    wantsLeader,
    wantsRank: wantsLeader && properName && Boolean(metric),
    rankPosition,
    wantsNews,
    wantsWeb,
    wantsCompare,
    period,
    hasProperName: properName,
    question,
  };
}

const ANAPHORA_RE =
  /^(e |ed |allora |quindi )?(chi (e|è) (secondo|terzo|quarto)|il (secondo|terzo)|la stessa|lo stesso|e lui|e lei|e loro|perche|perché|come mai)\b/i;

/**
 * Resolve short follow-ups ("e chi è secondo?", "perché?") against the last
 * user question. The browser sends recent turns; the server remains stateless.
 */
export function mergeFollowUp(history: ChatTurn[], question: string): string {
  const lastUser = [...history].reverse().find((turn) => turn.role === "user" && turn.text.trim());
  if (!lastUser || question.trim().length > 90) return question;
  if (!ANAPHORA_RE.test(question.trim())) return question;
  return `${lastUser.text.trim()} — ${question.trim()}`;
}
