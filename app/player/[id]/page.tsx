import Link from "next/link";
import { notFound } from "next/navigation";
import { getInjuries } from "@/lib/euroleague";
import { aggregateShots, getRecentGames } from "@/lib/analytics";
import { getPlayerProfile } from "@/lib/player";
import { fmtDate } from "@/lib/format";
import { HeatLegend, ShotCourt, ZoneTable } from "@/components/court";
import { PerfGauge, PiBreakdown } from "@/components/perf";
import { BarSeries, SplitBar, TrendLine } from "@/components/charts";
import { HighlightsFeed } from "@/components/highlights";
import { Callout, Card, Chip, Empty, SectionTitle, Stat, TeamLogo } from "@/components/ui";

export const revalidate = 30;

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params) {
  const { id } = await params;
  const profile = await getPlayerProfile(id);
  return { title: `${profile?.name ?? "Giocatore"} · CourtVision AI` };
}

export default async function PlayerPage({ params }: Params) {
  const { id } = await params;
  const profile = await getPlayerProfile(id);
  if (!profile) notFound();

  const [games, injuries] = await Promise.all([
    profile.teamId ? getRecentGames(profile.teamId, 3) : Promise.resolve([]),
    getInjuries(),
  ]);

  const agg = aggregateShots(games, id);
  const recent = [...profile.games].slice(0, 8).reverse();
  const avg = (values: number[]) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0);
  const highlights = games
    .flatMap((g) => g.highlights)
    .filter((h) => h.athleteId === id)
    .slice(0, 8);
  const injury = injuries.find((i) => i.athleteId === id);
  const season = profile.season;

  const piParts = season
    ? [
        { label: "Punti", value: season.pts.toFixed(1), pct: season.pts / 32 },
        { label: "Rimbalzi", value: season.reb.toFixed(1), pct: season.reb / 13 },
        { label: "Assist", value: season.ast.toFixed(1), pct: season.ast / 10 },
        { label: "Difesa (STL+BLK)", value: (season.stl + season.blk).toFixed(1), pct: (season.stl + season.blk) / 4 },
        { label: "Palle perse", value: season.tov.toFixed(1), pct: 1 - season.tov / 5 },
        { label: "FG%", value: `${season.fgPct.toFixed(1)}%`, pct: season.fgPct / 62 },
      ]
    : [];

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-6">
      <div className="flex items-center justify-between">
        <Link href="/players" className="text-[0.72rem] text-fog hover:text-lime">
          ← Tutti i giocatori
        </Link>
        {profile.teamId && (
          <Link href={`/team/${profile.teamId}`} className="text-[0.72rem] text-fog hover:text-lime">
            Dossier squadra →
          </Link>
        )}
      </div>

      <Card className="mt-3 overflow-hidden">
        <div className="relative flex flex-wrap items-center gap-5 p-5">
          <div className="pointer-events-none absolute inset-0 grid-lines opacity-25" />
          <div className="relative h-24 w-24 overflow-hidden rounded-2xl border border-white/10 bg-white/5">
            {profile.headshot ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.headshot} alt={profile.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xl font-bold text-white/40">
                {profile.name.slice(0, 2)}
              </div>
            )}
          </div>
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-white">{profile.name}</h1>
              {injury && <Chip tone={/out|suspension/i.test(injury.status) ? "rose" : "amber"}>{injury.status}</Chip>}
              {profile.pi !== null && <Chip tone="lime">PI {profile.pi}</Chip>}
            </div>
            <div className="mono mt-1 text-[0.72rem] text-fog">
              {profile.teamAbbr ?? "—"} · {profile.position ?? "—"} · #{profile.jersey ?? "—"} · {profile.height ?? "—"} ·{" "}
              {profile.age ?? "—"} anni
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {profile.experience !== undefined && <Chip tone="neutral">{profile.experience} anni EuroLeague</Chip>}
              {profile.birthPlace && <Chip tone="neutral">{profile.birthPlace}</Chip>}
              {profile.season && <Chip tone="neutral">{profile.season.gp} partite</Chip>}
            </div>
          </div>
          {profile.teamId && (
            <Link
              href={`/team/${profile.teamId}`}
              className="ml-auto hidden items-center gap-2 rounded-xl border border-white/8 bg-white/[0.02] px-3 py-2 transition hover:border-lime/25 sm:flex"
            >
              <TeamLogo src={profile.teamLogo} alt={profile.teamAbbr ?? "team"} size={30} />
              <div>
                <div className="text-[0.72rem] font-medium text-white">{profile.teamName ?? "Squadra"}</div>
                <div className="mono text-[0.55rem] text-fog">dossier completo →</div>
              </div>
            </Link>
          )}
        </div>
      </Card>

      <section className="mt-5 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Card>
          <div className="label">Performance Index individuale</div>
          {season ? (
            <div className="mt-3 flex flex-wrap items-center gap-5">
              <PerfGauge value={profile.pi} size={120} caption="PI" sub="0-100" />
              <div className="min-w-[200px] flex-1">
                <PiBreakdown items={piParts} />
              </div>
            </div>
          ) : (
            <Empty title="Statistiche stagionali non disponibili" />
          )}
          <p className="mt-3 border-t border-white/5 pt-2 text-[0.6rem] leading-relaxed text-white/30">
            PI = (punti + 1,2·rimbalzi + 1,5·assist + 2·rubate + 2·stoppate − 1,2·palle perse) normalizzato su base 45,
            con bonus efficienza al tiro.
          </p>
        </Card>

        <Card>
          <div className="label">Medie stagionali</div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Stat label="Punti" value={season?.pts.toFixed(1) ?? "—"} tone="lime" />
            <Stat label="Rimbalzi" value={season?.reb.toFixed(1) ?? "—"} />
            <Stat label="Assist" value={season?.ast.toFixed(1) ?? "—"} />
            <Stat label="Minuti" value={season ? `${season.min.toFixed(1)}'` : "—"} />
            <Stat label="Rubate" value={season?.stl.toFixed(1) ?? "—"} />
            <Stat label="Stoppate" value={season?.blk.toFixed(1) ?? "—"} />
            <Stat label="FG%" value={season ? `${season.fgPct.toFixed(1)}%` : "—"} />
            <Stat label="3P%" value={season ? `${season.tpPct.toFixed(1)}%` : "—"} />
            <Stat label="FT%" value={season ? `${season.ftPct.toFixed(1)}%` : "—"} />
          </div>
          {profile.career && (
            <div className="mt-3 border-t border-white/5 pt-2.5">
              <div className="text-[0.55rem] uppercase tracking-wider text-fog">Carriera</div>
              <div className="mono mt-1 text-[0.68rem] text-white/55">
                {profile.career.gp} GP · {profile.career.pts.toFixed(1)} PTS · {profile.career.reb.toFixed(1)} REB ·{" "}
                {profile.career.ast.toFixed(1)} AST
              </div>
            </div>
          )}
        </Card>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Heat map personale"
          title="Dove prende i tiri"
          hint={`Campione: ultime ${games.length} partite della squadra in cui ha tirato. Coordinate reali del play-by-play.`}
        />
        <Card>
          {agg.attempts >= 3 ? (
            <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
              <div>
                <ShotCourt heat={agg.heat} shots={agg.shots} showDots />
                <HeatLegend shots={agg.attempts} made={agg.makes} />
              </div>
              <div>
                <div className="grid grid-cols-3 gap-2">
                  <Stat label="Tiri" value={agg.attempts} />
                  <Stat label="da 3" value={`${agg.threeMakes}/${agg.threeAttempts}`} />
                  <Stat label="Punti" value={agg.points} />
                </div>
                <ZoneTable zones={agg.zones} />
                <div className="mt-3 space-y-1">
                  {agg.playTypes.slice(0, 4).map((p) => (
                    <div key={p.label} className="flex items-center justify-between text-[0.66rem]">
                      <span className="text-white/45">{p.label}</span>
                      <span className="mono text-white/75">
                        {p.makes}/{p.attempts} · {p.ppp.toFixed(2)} ppp
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <Empty
              title="Campione insufficiente"
              hint="Servono almeno 3 tiri registrati nelle ultime partite della squadra."
            />
          )}
        </Card>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Grafici"
          title="Produzione e trend"
          hint="Serie calcolata dal game log EuroLeague: barre per gara, linea di impatto e percentuali al tiro."
        />
        {recent.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <div className="flex items-center justify-between gap-2">
                <div className="label">Punti per gara</div>
                <Chip tone="lime">media {avg(recent.map((g) => g.pts)).toFixed(1)}</Chip>
              </div>
              <BarSeries
                items={recent.map((g) => ({
                  label: g.opponent ?? "—",
                  value: g.pts,
                  hint: g.result,
                }))}
              />
            </Card>
            <Card>
              <div className="flex items-center justify-between gap-2">
                <div className="label">Impatto per gara</div>
                <Chip tone="cyan">media {avg(recent.map((g) => g.impact)).toFixed(1)}</Chip>
              </div>
              <TrendLine
                items={recent.map((g) => ({ label: g.opponent ?? "—", value: g.impact }))}
                id={`impact-${id}`}
              />
            </Card>
            <Card>
              <div className="label">Rimbalzi e assist</div>
              <div className="mt-2 text-[0.56rem] uppercase tracking-wider text-fog">
                Rimbalzi · media {avg(recent.map((g) => g.reb)).toFixed(1)}
              </div>
              <BarSeries
                items={recent.map((g) => ({ label: g.opponent ?? "—", value: g.reb }))}
                height={64}
                color="#f6f4f1"
              />
              <div className="mt-3 text-[0.56rem] uppercase tracking-wider text-fog">
                Assist · media {avg(recent.map((g) => g.ast)).toFixed(1)}
              </div>
              <BarSeries items={recent.map((g) => ({ label: g.opponent ?? "—", value: g.ast }))} height={64} />
            </Card>
            <Card>
              <div className="label">Percentuali al tiro</div>
              <div className="mt-3 space-y-3">
                <SplitBar label="Tiri da 2 e da 3 (FG%)" value={season?.fgPct ?? 0} note="stagione in corso" />
                <SplitBar label="Tiri da 3 (3P%)" value={season?.tpPct ?? 0} color="#f6f4f1" />
                <SplitBar label="Tiri liberi (FT%)" value={season?.ftPct ?? 0} color="#a69c92" />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/5 pt-2">
                <Stat label="Punti/36′" value={season && season.min > 0 ? ((season.pts / season.min) * 36).toFixed(1) : "—"} />
                <Stat label="Palle perse" value={season?.tov.toFixed(1) ?? "—"} />
                <Stat label="Falli" value={season?.pf.toFixed(1) ?? "—"} />
              </div>
            </Card>
          </div>
        ) : (
          <Card>
            <Empty title="Grafici non disponibili" hint="Il game log EuroLeague non contiene gare per questo giocatore." />
          </Card>
        )}
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <SectionTitle kicker="Trend" title="Ultime partite" hint="Punti, rimbalzi, assist e impatto per gara (dal game log EuroLeague)." />
          <Card padded={false} className="overflow-hidden">
            {profile.games.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left">
                  <thead>
                    <tr className="border-b border-white/8 text-[0.55rem] uppercase tracking-wider text-fog">
                      <th className="px-3 py-2 font-medium">Partita</th>
                      <th className="px-3 py-2 text-right font-medium">MIN</th>
                      <th className="px-3 py-2 text-right font-medium">PTS</th>
                      <th className="px-3 py-2 text-right font-medium">REB</th>
                      <th className="px-3 py-2 text-right font-medium">AST</th>
                      <th className="px-3 py-2 text-right font-medium">TO</th>
                      <th className="px-3 py-2 text-right font-medium">Impatto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {profile.games.slice(0, 8).map((g) => (
                      <tr key={g.eventId} className="transition hover:bg-white/[0.02]">
                        <td className="px-3 py-2">
                          <div className="mono text-[0.66rem] text-white/70">
                            {g.result ?? ""} {g.opponent ? `vs ${g.opponent}` : ""}
                          </div>
                          <div className="text-[0.52rem] text-white/25">{g.date ? fmtDate(g.date) : "—"}</div>
                        </td>
                        <td className="mono px-3 py-2 text-right text-[0.66rem] text-white/50">{g.min.toFixed(0)}</td>
                        <td className="mono px-3 py-2 text-right text-[0.7rem] font-semibold text-white">{g.pts}</td>
                        <td className="mono px-3 py-2 text-right text-[0.66rem] text-white/60">{g.reb}</td>
                        <td className="mono px-3 py-2 text-right text-[0.66rem] text-white/60">{g.ast}</td>
                        <td className="mono px-3 py-2 text-right text-[0.66rem] text-white/40">{g.tov}</td>
                        <td className="mono px-3 py-2 text-right text-[0.7rem] font-semibold text-lime">{g.impact.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-5">
                <Empty title="Game log non disponibile" />
              </div>
            )}
          </Card>
        </div>

        <div>
          <SectionTitle kicker="Contratto" title="Salario e scadenze" />
          <Card padded={false} className="overflow-hidden">
            <div className="p-5">
              <Empty
                title="Contratto non pubblico"
                hint="EuroLeague non pubblica i compensi dei giocatori: per i riferimenti di mercato consulta HoopsHype o BasketNews."
              />
            </div>
            <div className="border-t border-white/8 px-4 py-2.5 text-[0.6rem] leading-relaxed text-white/30">
              Nessun salario viene stimato o inventato: il dato non è disponibile in una fonte ufficiale.
            </div>
          </Card>
        </div>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Giocate"
          title="Gli highlight del giocatore"
          hint="Canestri, stoppate e rubate attribuiti al giocatore nelle ultime partite."
        />
        <Card>{highlights.length ? <HighlightsFeed items={highlights} /> : <Empty title="Nessun highlight disponibile" hint="Servono azioni con il giocatore coinvolto." />}</Card>
      </section>

      <div className="mt-6">
        <Callout tone="amber">
          Il campione di tiri è limitato alle ultime partite disponibili: non rappresenta l&apos;intera stagione. Il PI è
          un indice descrittivo, non una previsione di rendimento futuro.
        </Callout>
      </div>
    </main>
  );
}
