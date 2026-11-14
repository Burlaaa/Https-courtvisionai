import Link from "next/link";
import { notFound } from "next/navigation";
import { getInjuries, getRoster, getTeamSchedule, parseResults, teamRef, type Json } from "@/nba/lib/espn";
import { aggregateShots, getRecentGames } from "@/nba/lib/analytics";
import { getLeagueTable, piComponents } from "@/nba/lib/league";
import { getRosterWithStats, teamPayroll } from "@/nba/lib/player";
import { buildTeamReport } from "@/nba/lib/team-report";
import { TeamNarrative, TeamStatsDossier } from "@/nba/components/team-report";
import { fmtDate, fmtSalary, fmtTime } from "@/nba/lib/format";
import { PerfGauge, PiBreakdown, Radar, RankPill } from "@/nba/components/perf";
import { HeatLegend, ShotCourt, ZoneTable } from "@/nba/components/court";
import { HighlightsFeed } from "@/nba/components/highlights";
import { Callout, Card, Chip, Empty, SectionTitle, Stat, TeamLogo } from "@/nba/components/ui";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params) {
  const { id } = await params;
  const table = await getLeagueTable();
  const ref = table.refs[id];
  return { title: `${ref?.name ?? "Squadra"} · CourtVision AI` };
}

function upcoming(events: Json[], teamId: string) {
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

const fmtMetric = (key: string, value: number) => {
  switch (key) {
    case "efg":
    case "tovPct":
    case "ftRate":
    case "threeRate":
      return `${(value * 100).toFixed(1)}%`;
    case "astTo":
      return value.toFixed(2);
    default:
      return value.toFixed(1);
  }
};

export default async function TeamPage({ params }: Params) {
  const { id } = await params;
  const table = await getLeagueTable();
  const ref = table.refs[id];
  if (!ref) notFound();

  const metrics = table.byId[id];
  const rankings = table.rankings[id];
  const pi = table.pi[id];
  const luck = table.luck[id];

  const [games, schedule, rosterStats, injuries, roster] = await Promise.all([
    getRecentGames(id, 3),
    getTeamSchedule(id),
    getRosterWithStats(id, 9),
    getInjuries(),
    getRoster(id),
  ]);

  const agg = aggregateShots(games);
  const results = parseResults(schedule, id, 8);
  const next = upcoming(schedule, id);
  const payroll = teamPayroll(roster);
  const teamInjuries = injuries.filter((i) => i.teamId === id);
  const highlights = games.flatMap((g) => g.highlights).slice(0, 10);

  const season = metrics?.season;
  const report = metrics && rankings
    ? buildTeamReport({
        metrics,
        rankings,
        games,
        agg,
        roster: rosterStats,
        injuries: teamInjuries,
        results,
        next,
      })
    : null;

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-6">
      <div className="flex items-center justify-between">
        <Link href="/nba/teams" className="text-[0.72rem] text-fog hover:text-lime">
          ← Tutte le squadre
        </Link>
        <Link href="/nba/insights" className="text-[0.72rem] text-fog hover:text-lime">
          Insights di lega →
        </Link>
      </div>

      <Card className="mt-3 overflow-hidden">
        <div className="relative flex flex-wrap items-center gap-5 p-5">
          <div className="pointer-events-none absolute inset-0 grid-lines opacity-25" />
          <TeamLogo src={ref.logo} alt={ref.abbr} size={72} />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-white">{ref.name}</h1>
              <Chip tone="lime">PI {pi ?? "—"}</Chip>
              {season && <Chip tone="neutral">{season.streak}</Chip>}
            </div>
            <div className="mono mt-1 text-[0.72rem] text-fog">
              {season ? `${season.wins}-${season.losses} (${(season.winPct * 100).toFixed(1)}%)` : "record non disponibile"}
              {season?.last10 ? ` · ultime 10: ${season.last10}` : ""}
              {season?.home ? ` · casa ${season.home}` : ""}
              {season?.away ? ` · trasferta ${season.away}` : ""}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {next && (
                <Chip tone="cyan">
                  Prossima: {next.isHome ? "vs" : "@"} {next.opponent.abbr} · {fmtDate(next.date)} {fmtTime(next.date)}
                </Chip>
              )}
              {metrics && <Chip tone="neutral">{metrics.pace.toFixed(1)} possessi/48'</Chip>}
              {luck && (
                <Chip tone={luck.delta > 1 ? "lime" : luck.delta < -1 ? "rose" : "neutral"}>
                  Luck {luck.delta > 0 ? "+" : ""}
                  {luck.delta} W vs attese
                </Chip>
              )}
            </div>
          </div>
        </div>
      </Card>

      {report && <TeamNarrative team={ref} report={report} />}

      <section className="mt-5 grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Card>
          <div className="flex items-center justify-between">
            <div className="label">Performance Index</div>
            {rankings && <RankPill rank={rankings.netRtg.rank} of={rankings.netRtg.of} />}
          </div>
          {rankings ? (
            <div className="mt-3 flex flex-wrap items-center gap-5">
              <PerfGauge value={pi} size={120} caption="PI" sub="0-100" />
              <div className="min-w-[200px] flex-1">
                <PiBreakdown
                  items={piComponents(rankings).map((c) => ({
                    label: c.label,
                    pct: c.pct,
                    value: fmtMetric(c.key, c.value),
                    rank: c.rank,
                    of: c.of,
                    weight: c.weight,
                  }))}
                />
              </div>
            </div>
          ) : (
            <Empty title="Dati insufficienti" hint="La squadra non ha ancora partite registrate." />
          )}
          <p className="mt-3 border-t border-white/5 pt-2 text-[0.6rem] leading-relaxed text-white/30">
            PI = media pesata dei percentili di lega. Il rank mostrato a destra è quello del Net Rating.
          </p>
        </Card>

        <Card>
          <div className="label">Profilo percentile</div>
          {rankings ? (
            <div className="mt-1 flex justify-center">
              <Radar
                axes={[
                  { label: "Attacco", value: rankings.offRtg.pct * 100 },
                  { label: "Difesa", value: rankings.defRtg.pct * 100 },
                  { label: "Tiro", value: rankings.efg.pct * 100 },
                  { label: "Palla", value: rankings.tovPct.pct * 100 },
                  { label: "Rimbalzi", value: rankings.orb.pct * 100 },
                  { label: "Ritmo", value: rankings.pace.pct * 100 },
                ]}
              />
            </div>
          ) : (
            <Empty title="Radar non disponibile" />
          )}
          <p className="text-center text-[0.6rem] text-white/30">100 = miglior squadra della lega nella voce</p>
        </Card>
      </section>

      {metrics && rankings && <TeamStatsDossier metrics={metrics} rankings={rankings} agg={agg} />}

      <section className="mt-8">
        <SectionTitle
          kicker="Heat map di squadra"
          title="Dove tira, da dove segna"
          hint={`Campione: ultime ${games.length} partite concluse. Coordinate reali del play-by-play aggregate.`}
        />
        <Card>
          {agg.attempts >= 10 ? (
            <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
              <div>
                <ShotCourt heat={agg.heat} shots={agg.shots} />
                <HeatLegend shots={agg.attempts} made={agg.makes} />
              </div>
              <div>
                <div className="grid grid-cols-2 gap-2">
                  <Stat label="Tiri" value={agg.attempts} sub={`${agg.games} partite`} />
                  <Stat label="da 3" value={`${agg.threeMakes}/${agg.threeAttempts}`} />
                  <Stat label="Punti in area" value={agg.paintPoints} sub={`${agg.games} gare`} />
                  <Stat label="Contropiede" value={agg.fastBreakPoints} sub={`${agg.games} gare`} />
                </div>
                <ZoneTable zones={agg.zones} />
              </div>
            </div>
          ) : (
            <Empty title="Campione insufficiente" hint="Servono partite concluse con play-by-play." />
          )}
        </Card>
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-2">
        <div>
          <SectionTitle kicker="Azioni" title="Tipologia di conclusioni" hint="Aggregato sulle ultime gare: tentativi, canestri e punti per tiro." />
          <Card padded={false} className="overflow-hidden">
            {agg.playTypes.length ? (
              <div className="divide-y divide-white/5">
                {agg.playTypes.map((p) => (
                  <div key={p.label} className="flex items-center justify-between px-4 py-2.5">
                    <div>
                      <div className="text-[0.76rem] font-medium text-white">{p.label}</div>
                      <div className="mono text-[0.58rem] text-white/30">{p.attempts} tentativi</div>
                    </div>
                    <div className="text-right">
                      <div className="mono text-[0.76rem] text-white">
                        {p.makes}/{p.attempts}
                      </div>
                      <div className="mono text-[0.58rem] text-fog">{p.ppp.toFixed(2)} ppp</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-5">
                <Empty title="Nessuna azione disponibile" />
              </div>
            )}
          </Card>
        </div>

        <div>
          <SectionTitle kicker="Risultati" title="Ultime partite" hint="Punteggi dal calendario ufficiale." />
          <Card padded={false} className="overflow-hidden">
            {results.length ? (
              <div className="divide-y divide-white/5">
                {results.map((r) => (
                  <Link key={r.gameId} href={`/nba/game/${r.gameId}`} className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-white/[0.03]">
                    <Chip tone={r.won ? "mint" : "rose"}>{r.won ? "V" : "P"}</Chip>
                    <TeamLogo src={r.opponent.logo} alt={r.opponent.abbr} size={18} />
                    <span className="text-[0.72rem] text-white/70">
                      {r.isHome ? "vs" : "@"} {r.opponent.abbr}
                    </span>
                    <span className="mono ml-auto text-[0.72rem] text-white">
                      {r.teamScore}-{r.oppScore}
                    </span>
                    <span className="mono text-[0.58rem] text-white/25">{fmtDate(r.date)}</span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="p-5">
                <Empty title="Nessun risultato" />
              </div>
            )}
          </Card>
        </div>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Roster"
          title="Performance Index dei giocatori"
          hint="PI individuale calcolato sulle medie stagionali. Clicca per heat map, contratti e highlights."
        />
        <Card padded={false} className="overflow-hidden">
          <div className="grid grid-cols-[1.6fr_0.7fr_0.6fr_1.2fr_0.8fr] gap-2 border-b border-white/8 px-4 py-2.5 text-[0.58rem] uppercase tracking-wider text-fog">
            <span>Giocatore</span>
            <span className="text-right">PI</span>
            <span className="text-right">P/R/A</span>
            <span className="text-right">Minuti</span>
            <span className="text-right">Salario</span>
          </div>
          <div className="divide-y divide-white/5">
            {rosterStats.map((p) => (
              <Link
                key={p.id}
                href={`/nba/player/${p.id}`}
                className="grid grid-cols-[1.6fr_0.7fr_0.6fr_1.2fr_0.8fr] items-center gap-2 px-4 py-2.5 transition hover:bg-white/[0.03]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <TeamLogo src={p.headshot} alt={p.name} size={24} />
                  <div className="min-w-0">
                    <div className="truncate text-[0.76rem] font-medium text-white">{p.name}</div>
                    <div className="mono text-[0.56rem] text-white/30">
                      {p.position ?? "—"} · {p.age ?? "—"} anni
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <span className="mono text-[0.8rem] font-semibold text-lime">{p.pi ?? "—"}</span>
                </div>
                <div className="mono text-right text-[0.66rem] text-white/60">
                  {p.season ? `${p.season.pts.toFixed(0)}/${p.season.reb.toFixed(0)}/${p.season.ast.toFixed(0)}` : "—"}
                </div>
                <div className="mono text-right text-[0.66rem] text-white/60">
                  {p.season ? `${p.season.min.toFixed(1)}'` : "—"}
                </div>
                <div className="mono text-right text-[0.68rem] text-white/70">{fmtSalary(p.salary)}</div>
              </Link>
            ))}
            {!rosterStats.length && (
              <div className="p-5">
                <Empty title="Roster non disponibile" />
              </div>
            )}
          </div>
        </Card>
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div>
          <SectionTitle kicker="Contratti" title="Monte ingaggi" hint="Salari della stagione corrente dal roster ESPN." />
          <Card>
            <div className="grid grid-cols-3 gap-2">
              <Stat label="Payroll" value={fmtSalary(payroll.total)} tone="lime" />
              <Stat label="Contratti" value={payroll.count} />
              <Stat label="Top salario" value={fmtSalary(payroll.top?.salary)} sub={payroll.top?.name} />
            </div>
            <div className="mt-3 space-y-1.5">
              {payroll.top && [...roster]
                .filter((p) => (p.salary ?? 0) > 0)
                .sort((a, b) => (b.salary ?? 0) - (a.salary ?? 0))
                .slice(0, 5)
                .map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-[0.7rem]">
                    <span className="truncate text-white/55">{p.name}</span>
                    <span className="mono text-white">
                      {fmtSalary(p.salary)}
                      {p.yearsRemaining ? ` · ${p.yearsRemaining}a` : ""}
                    </span>
                  </div>
                ))}
            </div>
          </Card>
        </div>

        <div>
          <SectionTitle kicker="Infermeria" title="Disponibilità" hint="Report ESPN per la squadra." />
          <Card padded={false} className="overflow-hidden">
            {teamInjuries.length ? (
              <div className="divide-y divide-white/5">
                {teamInjuries.map((i) => (
                  <div key={i.athleteId} className="flex items-center gap-3 px-4 py-2.5">
                    <TeamLogo src={i.headshot} alt={i.name} size={24} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[0.76rem] text-white">{i.name}</div>
                      <div className="mono text-[0.56rem] text-fog">{i.position ?? "—"}</div>
                    </div>
                    <Chip tone={/out|suspension/i.test(i.status) ? "rose" : "amber"}>{i.status}</Chip>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-5">
                <Empty title="Nessun infortunio segnalato" />
              </div>
            )}
          </Card>
        </div>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Highlights"
          title="Le giocate che hanno deciso le ultime partite"
          hint="Canestri, stoppate e rubate estratti dal play-by-play, con priorità a clutch, dunk e triple."
        />
        <Card>{highlights.length ? <HighlightsFeed items={highlights} /> : <Empty title="Nessun highlight disponibile" />}</Card>
      </section>

      <div className="mt-6">
        <Callout tone="amber">
          I dati di tiro sono un campione delle ultime partite, non l&apos;intera stagione. Con poche gare i percentili
          sono instabili: usali per capire l&apos;identità della squadra, non come verità assoluta.
        </Callout>
      </div>
    </main>
  );
}
