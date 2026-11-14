import { getTeamSchedule, parseResults, type Game, type TeamResult } from "./euroleague";
import { restDays } from "./format";

export interface FormSplit {
  gp: number;
  wins: number;
  losses: number;
  pf: number;
  pa: number;
  margin: number;
}

export interface TeamForm {
  teamId: string;
  last5: FormSplit;
  last10: FormSplit;
  home: FormSplit;
  away: FormSplit;
  restDays: number | null;
  lastGameDate?: string;
  results: ("V" | "P")[];
}

const EMPTY_SPLIT: FormSplit = { gp: 0, wins: 0, losses: 0, pf: 0, pa: 0, margin: 0 };

function summarize(results: TeamResult[]): FormSplit {
  if (!results.length) return { ...EMPTY_SPLIT };
  const gp = results.length;
  const wins = results.filter((r) => r.won).length;
  const pf = results.reduce((s, r) => s + r.teamScore, 0) / gp;
  const pa = results.reduce((s, r) => s + r.oppScore, 0) / gp;
  return {
    gp,
    wins,
    losses: gp - wins,
    pf,
    pa,
    margin: pf - pa,
  };
}

/**
 * Form is computed from completed games before the target tip-off. We use the
 * schedule (not the box score) so this stays cheap enough for a full slate.
 */
export async function getTeamForm(teamId: string, before?: string): Promise<TeamForm> {
  const events = await getTeamSchedule(teamId);
  const cutoff = before ? +new Date(before) : Date.now();
  const valid = events.filter((e) => {
    const t = +new Date(e?.date ?? 0);
    return Number.isFinite(t) && t < cutoff;
  });
  const results = parseResults(valid, teamId, 20);
  const last = results[0];

  return {
    teamId,
    last5: summarize(results.slice(0, 5)),
    last10: summarize(results.slice(0, 10)),
    home: summarize(results.filter((r) => r.isHome)),
    away: summarize(results.filter((r) => !r.isHome)),
    restDays: last ? restDays(last.date, new Date(cutoff)) : null,
    lastGameDate: last?.date,
    results: results.slice(0, 10).map((r) => (r.won ? "V" : "P")),
  };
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

/** One form snapshot per team, relative to its first game on the slate. */
export async function getFormsForGames(games: Game[]): Promise<Record<string, TeamForm>> {
  const dates = new Map<string, string>();
  for (const game of games) {
    for (const team of [game.home, game.away]) {
      const previous = dates.get(team.id);
      if (!previous || +new Date(game.date) < +new Date(previous)) dates.set(team.id, game.date);
    }
  }
  const entries = await mapLimit([...dates.entries()], 6, async ([id, date]) => {
    return [id, await getTeamForm(id, date)] as const;
  });
  return Object.fromEntries(entries);
}
