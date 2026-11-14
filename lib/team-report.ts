import type { RecentGame, ShotAggregate, TeamMetrics } from "./analytics";
import { fmtPct } from "./format";
import type { Injury, TeamResult } from "./euroleague";
import type { TeamRankings } from "./league";
import type { RosterWithStats } from "./player";

export interface TeamReportMetric {
  key: string;
  label: string;
  value: string;
  rank: number;
  of: number;
}

export interface TeamReportPlayer {
  id: string;
  name: string;
  headshot?: string;
  pi: number;
  line: string;
  efficiency: string;
  note: string;
}

export interface TeamReport {
  headline: string;
  identity: string;
  paragraphs: string[];
  attack: string;
  defense: string;
  bestPlayer?: TeamReportPlayer;
  strengths: TeamReportMetric[];
  weaknesses: TeamReportMetric[];
  watch: string[];
  sampleGames: number;
}

interface TeamReportInput {
  metrics: TeamMetrics;
  rankings: TeamRankings;
  games: RecentGame[];
  agg: ShotAggregate;
  roster: RosterWithStats[];
  injuries: Injury[];
  results: TeamResult[];
  next?: { date: string; opponent: { abbr: string }; isHome: boolean } | null;
}

const signed = (value: number) => `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
const average = (value: number) => value.toFixed(1);

function pressureLabel(rankings: TeamRankings) {
  if (rankings.pressure.pct >= 0.67) return "alta";
  if (rankings.pressure.pct <= 0.33) return "bassa";
  return "nella media";
}

function defenseLabel(rankings: TeamRankings) {
  if (rankings.defRtg.rank <= 10) return "difesa da top 10";
  if (rankings.defRtg.rank <= 15) return "difesa nella metà alta";
  if (rankings.defRtg.rank >= 25) return "difesa in difficoltà";
  return "difesa nella media";
}

function attackLabel(metrics: TeamMetrics, paintShare: number) {
  if (metrics.threeRate >= 0.4) return "attacco perimetrale";
  if (paintShare >= 0.44) return "attacco orientato all'area";
  return "attacco equilibrato";
}

function lastFive(results: TeamResult[]) {
  const recent = results.slice(0, 5);
  if (!recent.length) return "nessun risultato recente";
  const wins = recent.filter((r) => r.won).length;
  return `${wins}-${recent.length - wins} nelle ultime ${recent.length}`;
}

function topPlayer(roster: RosterWithStats[]): TeamReportPlayer | undefined {
  const player = [...roster]
    .filter((p) => p.season && p.pi !== null)
    .sort((a, b) => (b.pi ?? 0) - (a.pi ?? 0))[0];
  if (!player?.season || player.pi === null) return undefined;
  const s = player.season;
  return {
    id: player.id,
    name: player.name,
    headshot: player.headshot,
    pi: player.pi,
    line: `${s.pts.toFixed(1)} PTS · ${s.reb.toFixed(1)} REB · ${s.ast.toFixed(1)} AST`,
    efficiency: `${s.fgPct.toFixed(1)}% FG · ${s.tpPct.toFixed(1)}% 3P · ${s.ftPct.toFixed(1)}% FT`,
    note: `${s.min.toFixed(1)}' di media in ${s.gp} gare. È il PI più alto del roster caricato.`,
  };
}

export function buildTeamReport(input: TeamReportInput): TeamReport {
  const { metrics: m, rankings: r, agg, roster, injuries, results, next } = input;
  const paintShare = agg.points > 0 ? agg.paintPoints / agg.points : 0;
  const fastShare = agg.points > 0 ? agg.fastBreakPoints / agg.points : 0;
  const pressure = m.steals + m.blocks;
  const pressureText = pressureLabel(r);
  const defenseText = defenseLabel(r);
  const attackText = attackLabel(m, paintShare);
  const bestPlayer = topPlayer(roster);
  const recent = lastFive(results);
  const injured = injuries.filter((i) => /out|doubtful|questionable|day-to-day/i.test(i.status));

  const pool: TeamReportMetric[] = [
    { key: "netRtg", label: "Net rating", value: signed(m.netRtg), rank: r.netRtg.rank, of: r.netRtg.of },
    { key: "offRtg", label: "Offensive rating", value: average(m.offRtg), rank: r.offRtg.rank, of: r.offRtg.of },
    { key: "defRtg", label: "Defensive rating", value: average(m.defRtg), rank: r.defRtg.rank, of: r.defRtg.of },
    { key: "ts", label: "True shooting", value: pct(m.ts), rank: r.ts.rank, of: r.ts.of },
    { key: "efg", label: "eFG%", value: pct(m.efg), rank: r.efg.rank, of: r.efg.of },
    { key: "tovPct", label: "Palle perse", value: pct(m.tovPct), rank: r.tovPct.rank, of: r.tovPct.of },
    { key: "pressure", label: "Pressione (STL+BLK)", value: average(pressure), rank: r.pressure.rank, of: r.pressure.of },
    { key: "fouls", label: "Falli", value: average(m.fouls), rank: r.fouls.rank, of: r.fouls.of },
  ];

  const ranked = [...pool].sort((a, b) => a.rank - b.rank);
  const strengths = (ranked.filter((x) => x.rank <= 10).slice(0, 3).length
    ? ranked.filter((x) => x.rank <= 10).slice(0, 3)
    : ranked.slice(0, 2));
  const weaknesses = [...pool]
    .filter((x) => x.rank >= Math.ceil(x.of * 0.7))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 2);

  const watch: string[] = [];
  if (m.tovPct >= 0.14) {
    watch.push(`Le palle perse valgono il ${pct(m.tovPct)} dei possessi: contro pressione alta il margine si erode.`);
  } else {
    watch.push(`Gestione della palla sopra la media: ${pct(m.tovPct)} di palle perse sui possessi.`);
  }
  if (m.fouls >= 22) {
    watch.push(`Con ${average(m.fouls)} falli a gara, la squadra regala tiri liberi e rischia problemi di rotazione.`);
  } else {
    watch.push(`Disciplina accettabile: ${average(m.fouls)} falli a gara.`);
  }
  if (fastShare >= 0.14) {
    watch.push(`La transizione produce il ${pct(fastShare)} dei punti nel campione recente: non va concessa in campo aperto.`);
  } else {
    watch.push(`Poco contropiede (${pct(fastShare)} dei punti recenti): attacca soprattutto a difesa schierata.`);
  }
  if (bestPlayer) {
    watch.push(`${bestPlayer.name} è il riferimento offensivo: ${bestPlayer.line}.`);
  }

  const paragraphs = [
    `${m.team.shortName} viaggia a ${average(m.pf)} punti segnati e ${average(m.pa)} subiti, con ${recent}${next ? `; la prossima è ${next.isHome ? "in casa contro" : "in trasferta contro"} ${next.opponent.abbr}` : ""}. Il dato di sintesi è un Net Rating di ${signed(m.netRtg)}, ${r.netRtg.rank}° su ${r.netRtg.of} nella lega.`,
    `In attacco il profilo è ${attackText}: ${pct(m.threeRate)} dei tiri arriva da tre e il ${pct(paintShare)} dei punti nel campione recente nasce in area, con ${pct(fastShare)} in contropiede. La palla circola con ${average(m.assists)} assist e un rapporto AST/TO di ${m.astTo.toFixed(2)}; il ${pct(m.astPct)} dei canestri è assistito.`,
    `In difesa il dato è ${average(m.defRtg)} di defensive rating (${defenseText}), con ${average(pressure)} recuperi più stoppate a gara: pressione ${pressureText}. A rimbalzo la squadra prende ${average(m.rebounds)} totali, di cui ${average(m.orb)} offensivi.`,
    `${bestPlayer ? `${bestPlayer.name} è il giocatore con il PI più alto: ${bestPlayer.line}.` : "Il roster non espone ancora un profilo giocatore affidabile."} La dinamica da seguire è ${m.astTo >= 1.7 ? "la circolazione di palla" : "la creazione individuale"}: ${m.astTo >= 1.7 ? "quando gli assist superano le palle perse, l'attacco trova il ritmo" : "con poco movimento la squadra dipende dai singoli"}${injured.length ? `; ${injured.length} giocatore/i è nel report infortuni.` : "."}`,
  ];

  return {
    headline: `${m.team.shortName}: ${attackText}, ${defenseText}`,
    identity: `${attackText}, pressione ${pressureText}, ritmo ${m.pace >= 101 ? "alto" : m.pace <= 95 ? "controllato" : "medio"}.`,
    paragraphs,
    attack: `${pct(m.threeRate)} 3PAr · ${pct(paintShare)} punti in area · ${pct(fastShare)} contropiede`,
    defense: `${average(m.defRtg)} DRtg · ${average(pressure)} STL+BLK · ${average(m.fouls)} falli`,
    bestPlayer,
    strengths,
    weaknesses,
    watch,
    sampleGames: agg.games,
  };
}
