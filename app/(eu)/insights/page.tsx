import Link from "next/link";
import { getSlate } from "@/lib/euroleague";
import { analyzeSlate } from "@/lib/game";
import { getLeagueTable, leaders } from "@/lib/league";
import { fmtPct, fmtSigned } from "@/lib/format";
import { PerfGauge } from "@/components/perf";
import { Callout, Card, Chip, SectionTitle, Stat, TeamLogo } from "@/components/ui";

export const revalidate = 60;

const num = (n: number, d = 1) => n.toFixed(d);

function LeaderList({
  rows,
  format,
  direction = "high",
}: {
  rows: { teamId: string; name: string; abbr: string; logo: string; value: number; extra?: string }[];
  format: (n: number) => string;
  direction?: "high" | "low";
}) {
  return (
    <div className="space-y-1.5">
      {rows.map((r, i) => (
        <Link key={r.teamId} href={`/team/${r.teamId}`} className="flex items-center gap-2 text-[0.72rem] transition hover:text-lime">
          <span className="mono w-3 text-[0.55rem] text-white/25">{i + 1}</span>
          <TeamLogo src={r.logo} alt={r.abbr} size={16} />
          <span className="min-w-0 flex-1 truncate text-white/65">{r.name}</span>
          {r.extra && <span className="mono text-[0.55rem] text-white/25">{r.extra}</span>}
          <span className={direction === "high" ? "mono font-semibold text-lime" : "mono font-semibold text-rose"}>
            {format(r.value)}
          </span>
        </Link>
      ))}
    </div>
  );
}

export default async function InsightsPage() {
  const slate = await getSlate();
  const [table, slateAnalysis] = await Promise.all([
    getLeagueTable(),
    analyzeSlate(slate.games, slate.date, slate.label),
  ]);

  const bestTeams = table.teams.slice(0, 5);
  const luckiest = [...table.teams].sort((a, b) => (table.luck[b.team.id]?.delta ?? 0) - (table.luck[a.team.id]?.delta ?? 0));
  const unluckiest = [...luckiest].reverse();

  const lastTen = [...table.teams]
    .map((t) => ({
      teamId: t.team.id,
      name: t.team.shortName,
      abbr: t.team.abbr,
      logo: t.team.logo,
      wins: Number(t.season.last10?.split("-")[0] ?? 0),
    }))
    .sort((a, b) => b.wins - a.wins)
    .slice(0, 5);

  const hotStreaks = [...table.teams]
    .filter((t) => /^V\d+/.test(t.season.streak))
    .sort((a, b) => Number(b.season.streak.slice(1)) - Number(a.season.streak.slice(1)))
    .slice(0, 5);
  const coldStreaks = [...table.teams]
    .filter((t) => /^P\d+/.test(t.season.streak))
    .sort((a, b) => Number(b.season.streak.slice(1)) - Number(a.season.streak.slice(1)))
    .slice(0, 5);

  const slateLeans = slate.games
    .map((game) => {
      const sim = slateAnalysis.simulations[game.id];
      const proj = slateAnalysis.projections[game.id];
      if (!sim || !proj) return null;
      const favorite = sim.homeWinProb >= sim.awayWinProb ? game.home : game.away;
      return { game, sim, proj, favorite, prob: Math.max(sim.homeWinProb, sim.awayWinProb) };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .sort((a, b) => b.prob - a.prob)
    .slice(0, 5);
  const bestPI = table.pi[bestTeams[0]?.team.id] ?? 0;

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Insights · dati che contano</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">I numeri più interessanti della lega</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">
            Leaderboard, squadre fortunate e sfortunate, tendenze e probabilità del modello. Tutto calcolato sui dati
            ufficiali EuroLeague di oggi.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Squadre" value={table.teams.length} />
          <Stat label="Partite oggi" value={slate.games.length} />
          <Stat
            label="Favorita max"
            value={slateLeans[0] ? fmtPct(slateLeans[0].prob, 0) : "—"}
            sub={slateLeans[0]?.favorite.abbr}
            tone="lime"
          />
        </div>
      </div>

      <section className="mt-7 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <div className="label">Top Performance Index</div>
              <p className="mt-1 text-[0.68rem] text-white/40">Le squadre più complete secondo i percentili di lega.</p>
            </div>
            <Link href="/teams" className="text-[0.62rem] text-lime/80 hover:text-lime">
              classifica →
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {bestTeams.map((t, i) => (
              <Link key={t.team.id} href={`/team/${t.team.id}`} className="flex items-center gap-2.5 rounded-lg px-1 py-1 transition hover:bg-white/[0.03]">
                <span className="mono w-3 text-[0.6rem] text-white/25">{i + 1}</span>
                <TeamLogo src={t.team.logo} alt={t.team.abbr} size={22} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[0.78rem] font-medium text-white">{t.team.shortName}</div>
                  <div className="mono text-[0.56rem] text-white/30">
                    {t.season.wins}-{t.season.losses} · Net {t.netRtg > 0 ? "+" : ""}
                    {num(t.netRtg)}
                  </div>
                </div>
                <span className="mono text-[0.82rem] font-bold text-lime">{table.pi[t.team.id]}</span>
              </Link>
            ))}
          </div>
          <div className="mt-3 border-t border-white/5 pt-2 text-[0.58rem] text-white/25">
            Miglior PI: {bestPI}/100
          </div>
        </Card>

        <Card>
          <div className="label">Chi è più forte del suo record</div>
          <p className="mt-1 text-[0.68rem] text-white/40">
            Scarto tra vittorie reali e vittorie attese (Pythagorean, esponente 14). Positivo = ha vinto più di quanto
            meritasse il point differential.
          </p>
          <div className="mt-3">
            <LeaderList
              rows={leaders(table, (m) => table.luck[m.team.id]?.delta ?? 0, {
                direction: "desc",
                limit: 5,
                extra: (m) => `${m.season.wins}W`,
              })}
              format={(n) => `${n > 0 ? "+" : ""}${n.toFixed(1)}`}
            />
          </div>
          <div className="mt-3 border-t border-white/5 pt-2">
            <div className="text-[0.55rem] uppercase tracking-wider text-fog">Le più sfortunate</div>
            <div className="mt-1.5">
              <LeaderList
                rows={unluckiest.slice(0, 3).map((m) => ({
                  teamId: m.team.id,
                  name: m.team.shortName,
                  abbr: m.team.abbr,
                  logo: m.team.logo,
                  value: table.luck[m.team.id]?.delta ?? 0,
                }))}
                format={(n) => `${n > 0 ? "+" : ""}${n.toFixed(1)}`}
                direction="low"
              />
            </div>
          </div>
        </Card>
      </section>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <div className="label">Miglior attacco</div>
          <div className="mt-2">
            <LeaderList rows={leaders(table, (m) => m.offRtg, { limit: 5 })} format={(n) => num(n)} />
          </div>
        </Card>
        <Card>
          <div className="label">Miglior difesa</div>
          <div className="mt-2">
            <LeaderList rows={leaders(table, (m) => m.defRtg, { direction: "asc", limit: 5 })} format={(n) => num(n)} />
          </div>
        </Card>
        <Card>
          <div className="label">Più veloci</div>
          <div className="mt-2">
            <LeaderList rows={leaders(table, (m) => m.pace, { limit: 5 })} format={(n) => num(n)} />
          </div>
        </Card>
        <Card>
          <div className="label">Più perimetrali</div>
          <div className="mt-2">
            <LeaderList rows={leaders(table, (m) => m.threeRate, { limit: 5 })} format={(n) => fmtPct(n, 1)} />
          </div>
        </Card>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card>
          <div className="label">Serie più calde</div>
          <div className="mt-2 space-y-1.5">
            {hotStreaks.length ? (
              hotStreaks.map((t) => (
                <Link key={t.team.id} href={`/team/${t.team.id}`} className="flex items-center gap-2 text-[0.72rem]">
                  <TeamLogo src={t.team.logo} alt={t.team.abbr} size={16} />
                  <span className="flex-1 truncate text-white/65">{t.team.shortName}</span>
                  <Chip tone="mint">{t.season.streak}</Chip>
                </Link>
              ))
            ) : (
              <div className="text-[0.68rem] text-fog">Nessuna serie vincente attiva.</div>
            )}
          </div>
        </Card>
        <Card>
          <div className="label">Serie più fredde</div>
          <div className="mt-2 space-y-1.5">
            {coldStreaks.length ? (
              coldStreaks.map((t) => (
                <Link key={t.team.id} href={`/team/${t.team.id}`} className="flex items-center gap-2 text-[0.72rem]">
                  <TeamLogo src={t.team.logo} alt={t.team.abbr} size={16} />
                  <span className="flex-1 truncate text-white/65">{t.team.shortName}</span>
                  <Chip tone="rose">{t.season.streak}</Chip>
                </Link>
              ))
            ) : (
              <div className="text-[0.68rem] text-fog">Nessuna serie negativa attiva.</div>
            )}
          </div>
        </Card>
        <Card>
          <div className="label">Migliori nelle ultime 10</div>
          <div className="mt-2 space-y-1.5">
            {lastTen.length ? (
              lastTen.map((t) => (
                <Link key={t.teamId} href={`/team/${t.teamId}`} className="flex items-center gap-2 text-[0.72rem]">
                  <TeamLogo src={t.logo} alt={t.abbr} size={16} />
                  <span className="flex-1 truncate text-white/65">{t.name}</span>
                  <span className="mono text-lime">{t.wins}-{Math.max(0, 10 - t.wins)}</span>
                </Link>
              ))
            ) : (
              <div className="text-[0.68rem] text-fog">Dati insufficienti.</div>
            )}
          </div>
        </Card>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Probabilità"
          title={`Le favorite più nette (${slate.label.toLowerCase()})`}
          hint="Probabilità dalla simulazione Monte Carlo e quota equa corrispondente. Nessun feed pubblico espone le quote EuroLeague."
          right={
            <Link href="/market" className="btn text-[0.72rem]">
              Tutte le probabilità →
            </Link>
          }
        />
        <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-5">
          {slateLeans.length ? (
            slateLeans.map((row) => (
              <Link key={row.game.id} href={`/game/${row.game.id}`} className="group">
                <Card className="h-full transition group-hover:border-lime/30">
                  <div className="flex items-center justify-between">
                    <Chip tone="lime">favorita</Chip>
                    <span className="mono text-[0.58rem] text-fog">
                      {row.game.away.abbr} @ {row.game.home.abbr}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <TeamLogo src={row.favorite.logo} alt={row.favorite.abbr} size={20} />
                    <span className="truncate text-[0.82rem] font-semibold leading-tight text-white">
                      {row.favorite.shortName}
                    </span>
                  </div>
                  <div className="mono mt-1 text-[0.6rem] text-fog">
                    proiezione {row.proj.awayPts.toFixed(0)}-{row.proj.homePts.toFixed(0)} · tot {row.proj.total.toFixed(0)}
                  </div>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="label text-[0.52rem]">prob.</span>
                    <span className="mono text-[0.9rem] font-bold text-lime">{fmtPct(row.prob, 1)}</span>
                  </div>
                  <div className="mono mt-1 text-right text-[0.6rem] text-white/35">
                    quota equa {(1 / Math.max(0.001, row.prob)).toFixed(2)}
                  </div>
                </Card>
              </Link>
            ))
          ) : (
            <div className="col-span-full text-[0.72rem] text-fog">Nessuna partita disponibile.</div>
          )}
        </div>
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <div className="label">Squadre più efficienti al tiro</div>
          <div className="mt-2">
            <LeaderList rows={leaders(table, (m) => m.efg, { limit: 6 })} format={(n) => fmtPct(n, 1)} />
          </div>
        </Card>
        <div className="space-y-3">
          <Card>
            <div className="label">Performance Index medio di lega</div>
            <div className="mt-2 flex items-center gap-4">
              <PerfGauge
                value={Math.round(table.teams.reduce((s, t) => s + (table.pi[t.team.id] ?? 0), 0) / Math.max(table.teams.length, 1))}
                size={90}
                caption="media"
              />
              <p className="text-[0.68rem] leading-relaxed text-white/45">
                Il PI è normalizzato sui percentili: la media di lega tende a 50 per costruzione. Una squadra sopra 70 è
                nel gruppo delle migliori.
              </p>
            </div>
          </Card>
          <Card>
            <div className="label">Nota metodologica</div>
            <p className="mt-1.5 text-[0.66rem] leading-relaxed text-white/45">
              Luck = vittorie reali − vittorie attese da PF/PA. Non predice il futuro da solo, ma segnala squadre con
              record gonfiato o depresso rispetto al gioco espresso.
            </p>
          </Card>
        </div>
      </section>

      <div className="mt-6">
        <Callout tone="amber">
          I dati sono aggiornati a pochi minuti fa e cambiano durante la giornata. Le metriche descrittive non sono
          consigli di scommessa: per quelle serve il modello partita, con probabilità e quota equa.
        </Callout>
      </div>
      <div className="mt-2 text-[0.6rem] text-white/25">
        Snapshot: {table.teams.length} squadre · {slate.games.length} partite nello slate · quote book non disponibili nel
        feed EuroLeague
      </div>
    </main>
  );
}
