import {
  getInjuries,
  getRoster,
  getTeamSchedule,
  getTeams,
  parseResults,
  type Game,
  type Injury,
  type RosterPlayer,
  type TeamRef,
  type TeamResult,
} from "./euroleague";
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

export function nextGame(events: Game[], teamId: string): TeamNextGame | null {
  const now = Date.now();
  const ev = events
    .filter((e) => !e.status.completed && +new Date(e.date) >= now)
    .sort((a, b) => +new Date(a.date) - +new Date(b.date))[0];
  if (!ev) return null;
  const isHome = ev.home.id === teamId;
  const opp = isHome ? ev.away : ev.home;
  if (!opp?.id) return null;
  return {
    date: ev.date,
    opponent: { id: opp.id, name: opp.name, shortName: opp.shortName, abbr: opp.abbr, logo: opp.logo },
    isHome,
  };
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
