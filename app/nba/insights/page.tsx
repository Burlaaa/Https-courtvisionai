import Link from "next/link";
import { getInjuries, getSlate } from "@/nba/lib/espn";
import { analyzeSlate } from "@/nba/lib/game";
import { getLeagueTable, leaders } from "@/nba/lib/league";
import { fmtOdds, fmtPct, fmtSigned } from "@/nba/lib/format";
import { PerfGauge } from "@/nba/components/perf";
import { Callout, Card, Chip, SectionTitle, Stat, TeamLogo } from "@/nba/components/ui";

export const dynamic = "force-dynamic";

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
        <Link key={r.teamId} href={`/nba/team/${r.teamId}`} className="flex items-center gap-2 text-[0.72rem] transition hover:text-lime">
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
  const [table, slateAnalysis, injuries] = await Promise.all([
    getLeagueTable(),
    analyzeSlate(slate.games, slate.date, slate.label),
    getInjuries(),
  ]);

  const bestTeams = table.teams.slice(0, 5);
  const luckiest = [...table.teams].sort((a, b) => (table.luck[b.team.id]?.delta ?? 0) - (table.luck[a.team.id]?.delta ?? 0));
  const unluckiest = [...luckiest].reverse();

  const injuryCount = new Map<string, number>();
  for (const i of injuries) {
    if (/out|suspension/i.test(i.status)) injuryCount.set(i.teamId, (injuryCount.get(i.teamId) ?? 0) + 1);
  }
  const mostInjured = [...injuryCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([teamId, count]) => ({
      teamId,
      name: table.refs[teamId]?.shortName ?? teamId,
      abbr: table.refs[teamId]?.abbr ?? "",
      logo: table.refs[teamId]?.logo ?? "",
      value: count,
    }));

  const hotStreaks = [...table.teams]
    .filter((t) => /^W\d+/.test(t.season.streak))
    .sort((a, b) => Number(b.season.streak.slice(1)) - Number(a.season.streak.slice(1)))
    .slice(0, 5);
  const coldStreaks = [...table.teams]
    .filter((t) => /^L\d+/.test(t.season.streak))
    .sort((a, b) => Number(b.season.streak.slice(1)) - Number(a.season.streak.slice(1)))
    .slice(0, 5);

  const marketEdges = slateAnalysis.picks.slice(0, 5);
  const bestPI = table.pi[bestTeams[0]?.team.id] ?? 0;

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Insights · dati che contano</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">I numeri più interessanti della lega</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">
            Leaderboard, squadre fortunate e sfortunate, tendenze, infermeria e scostamenti tra modello e mercato. Tutto
            calcolato sui dati di oggi.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Squadre" value={table.teams.length} />
          <Stat label="Partite oggi" value={slate.games.length} />
          <Stat label="Edge max" value={marketEdges[0] ? `+${(marketEdges[0].ev * 100).toFixed(1)}%` : "—"} tone="lime" />
        </div>
      </div>

      <section className="mt-7 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <div className="label">Top Performance Index</div>
              <p className="mt-1 text-[0.68rem] text-white/40">Le squadre più complete secondo i percentili di lega.</p>
            </div>
            <Link href="/nba/teams" className="text-[0.62rem] text-lime/80 hover:text-lime">
              classifica →
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {bestTeams.map((t, i) => (
              <Link key={t.team.id} href={`/nba/team/${t.team.id}`} className="flex items-center gap-2.5 rounded-lg px-1 py-1 transition hover:bg-white/[0.03]">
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
                <Link key={t.team.id} href={`/nba/team/${t.team.id}`} className="flex items-center gap-2 text-[0.72rem]">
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
                <Link key={t.team.id} href={`/nba/team/${t.team.id}`} className="flex items-center gap-2 text-[0.72rem]">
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
          <div className="label">Infermeria più pesante</div>
          <div className="mt-2 space-y-1.5">
            {mostInjured.length ? (
              mostInjured.map((t) => (
                <Link key={t.teamId} href={`/nba/team/${t.teamId}`} className="flex items-center gap-2 text-[0.72rem]">
                  <TeamLogo src={t.logo} alt={t.abbr} size={16} />
                  <span className="flex-1 truncate text-white/65">{t.name}</span>
                  <span className="mono text-rose">{t.value} out</span>
                </Link>
              ))
            ) : (
              <div className="text-[0.68rem] text-fog">Nessun giocatore out.</div>
            )}
          </div>
        </Card>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Modello vs mercato"
          title={`Dove il modello si discosta di più (${slate.label.toLowerCase()})`}
          hint="Le giocate con il valore atteso più alto: qui il prezzo del book è più generoso della probabilità stimata."
          right={
            <Link href="/nba/market" className="btn text-[0.72rem]">
              Value board →
            </Link>
          }
        />
        <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-5">
          {marketEdges.length ? (
            marketEdges.map((p) => (
              <Link key={`${p.gameId}-${p.label}`} href={`/nba/game/${p.gameId}`} className="group">
                <Card className="h-full transition group-hover:border-lime/30">
                  <div className="flex items-center justify-between">
                    <Chip tone={p.rating === "Forte" ? "lime" : "cyan"}>{p.rating}</Chip>
                    <span className="mono text-[0.58rem] text-fog">{p.gameLabel}</span>
                  </div>
                  <div className="mt-2 text-[0.82rem] font-semibold leading-tight text-white">{p.label}</div>
                  <div className="mono mt-1 text-[0.6rem] text-fog">
                    quota {fmtOdds(p.american)} · prob {fmtPct(p.prob, 0)}
                  </div>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="label text-[0.52rem]">EV</span>
                    <span className="mono text-[0.9rem] font-bold text-lime">+{(p.ev * 100).toFixed(1)}%</span>
                  </div>
                </Card>
              </Link>
            ))
          ) : (
            <div className="col-span-full text-[0.72rem] text-fog">Nessun edge rilevante oggi.</div>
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
          consigli di scommessa: per quelle serve il modello partita, con quote e valore atteso.
        </Callout>
      </div>
      <div className="mt-2 text-[0.6rem] text-white/25">
        Snapshot: {table.teams.length} squadre · {injuries.length} voci in infermeria · edge medio{" "}
        {slateAnalysis.picks.length
          ? fmtSigned((slateAnalysis.picks.reduce((s, p) => s + p.ev, 0) / slateAnalysis.picks.length) * 100, 1)
          : "—"}
        %
      </div>
    </main>
  );
}
