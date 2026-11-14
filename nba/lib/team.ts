import {
  getInjuries,
  getRoster,
  getTeamSchedule,
  getTeams,
  parseResults,
  teamRef,
  type Injury,
  type Json,
  type RosterPlayer,
  type TeamRef,
  type TeamResult,
} from "./espn";
import { getRecentGames, type RecentGame, type TeamMetrics } from "./analytics";
import { getLeagueTable, type LeagueTable, type Luck, type TeamRankings } from "./league";
import { getRosterWithStats, teamPayroll, type RosterWithStats } from "./player";

export interface TeamNextGame {
  date: string;
  opponent: TeamRef;
  isHome: boolean;
}

export interface TeamDossier {
  ref: TeamRef;
  metrics?: TeamMetrics;
  rankings?: TeamRankings;
  pi?: number;
  luck?: Luck;
  results: TeamResult[];
  next: TeamNextGame | null;
  injuries: Injury[];
  recent: RecentGame[];
  roster: RosterWithStats[];
  payroll: { total: number; count: number; top?: RosterPlayer };
  table: LeagueTable;
}

export function nextGame(events: Json[], teamId: string): TeamNextGame | null {
  const now = Date.now();
  const ev = events
    .filter((e) => !e?.competitions?.[0]?.status?.type?.completed && +new Date(e.date) >= now)
    .sort((a, b) => +new Date(a.date) - +new Date(b.date))[0];
  if (!ev) return null;
  const comp = ev.competitions?.[0] ?? {};
  const competitors: Json[] = comp.competitors ?? [];
  const me = competitors.find((c) => String(c?.team?.id) === teamId);
  const opp = competitors.find((c) => String(c?.team?.id) !== teamId);
  if (!opp) return null;
  return { date: ev.date, opponent: teamRef(opp.team ?? {}), isHome: me?.homeAway === "home" };
}

export async function getTeamDossier(
  teamId: string,
  opts: { recent?: boolean; roster?: boolean } = {},
): Promise<TeamDossier | null> {
  const [table, injuries, teams] = await Promise.all([getLeagueTable(), getInjuries(), getTeams()]);
  const ref = table.refs[teamId] ?? teams.find((t) => t.id === teamId);
  if (!ref) return null;

  const schedule = await getTeamSchedule(teamId);
  const results = parseResults(schedule, teamId, 6);
  const next = nextGame(schedule, teamId);
  const teamInjuries = injuries.filter((i) => i.teamId === teamId);

  const [recent, roster, payrollRoster] = await Promise.all([
    opts.recent ? getRecentGames(teamId, 3) : Promise.resolve<RecentGame[]>([]),
    opts.roster ? getRosterWithStats(teamId, 9) : Promise.resolve<RosterWithStats[]>([]),
    opts.roster ? getRoster(teamId) : Promise.resolve<RosterPlayer[]>([]),
  ]);

  const payroll = payrollRoster.length
    ? teamPayroll(payrollRoster)
    : { total: 0, count: 0, top: undefined as RosterPlayer | undefined };

  return {
    ref,
    metrics: table.byId[teamId],
    rankings: table.rankings[teamId],
    pi: table.pi[teamId],
    luck: table.luck[teamId],
    results,
    next,
    injuries: teamInjuries,
    recent,
    roster,
    payroll,
    table,
  };
}
