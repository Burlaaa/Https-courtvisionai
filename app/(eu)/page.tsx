import Link from "next/link";
import { getNews, getSlate, getStandings, getTeams } from "@/lib/euroleague";
import { analyzeSlate } from "@/lib/game";
import { fmtDateTime, fmtPct, fmtSigned } from "@/lib/format";
import { GameCard } from "@/components/game-card";
import { PlayerPerformanceList } from "@/components/player-props";
import { Callout, Card, Chip, Empty, SectionTitle, Stat, TeamLogo } from "@/components/ui";

export const revalidate = 60;

export default async function HomePage() {
  const slate = await getSlate();
  const analysis = await analyzeSlate(slate.games, slate.date, slate.label);
  const [news, standings, teams] = await Promise.all([getNews(6), getStandings(), getTeams()]);
  const byId = Object.fromEntries(teams.map((t) => [t.id, t]));

  const leans = slate.games
    .map((game) => {
      const sim = analysis.simulations[game.id];
      const proj = analysis.projections[game.id];
      if (!sim || !proj) return null;
      const favorite = sim.homeWinProb >= sim.awayWinProb ? game.home : game.away;
      const prob = Math.max(sim.homeWinProb, sim.awayWinProb);
      return { game, sim, proj, favorite, prob, fair: 1 / Math.max(0.001, prob) };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .sort((a, b) => b.prob - a.prob);

  const top = leans[0];
  const nextRound =
    slate.todayGames === 0 && slate.games.length
      ? {
          label: new Date(
            Date.UTC(Number(slate.date.slice(0, 4)), Number(slate.date.slice(4, 6)) - 1, Number(slate.date.slice(6, 8)), 12),
          ).toLocaleDateString("it-IT", {
            weekday: "long",
            day: "numeric",
            month: "long",
            timeZone: "Europe/Rome",
          }),
          count: slate.games.length,
        }
      : null;
  const table = Object.values(standings)
    .sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99))
    .slice(0, 8);

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      {/* hero */}
      <section className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <div className="relative overflow-hidden rounded-3xl border border-white/8 bg-gradient-to-br from-white/[0.06] via-transparent to-transparent p-6 sm:p-8">
          <div className="pointer-events-none absolute inset-0 grid-lines opacity-40" />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone="lime">
                <span className="live-dot h-1.5 w-1.5 rounded-full bg-lime" />
                Motore attivo
              </Chip>
              <Chip tone="violet">10.000 simulazioni · quote eque</Chip>
              <Chip tone="neutral">{slate.label}</Chip>
            </div>
            {slate.todayGames === 0 && (
              <div className="mt-4">
                <Callout tone="amber">
                  <span className="font-semibold">Oggi la lega non gioca.</span>{" "}
                  {nextRound
                    ? `Prossimo turno: ${nextRound.label} · ${nextRound.count} partite.`
                    : "Nessun turno in programma nel calendario."}
                </Callout>
              </div>
            )}
            <h1 className="mt-5 max-w-[18ch] text-4xl font-bold leading-[1.02] tracking-tight text-white sm:text-5xl">
              Ogni numero, <span className="text-lime">prima</span> della palla a due.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/55">
              Analista IA per l&apos;EuroLeague: stile di gioco, efficienza per possesso, heat map dei tiri reali,
              classifiche e probabilità del modello. Tutto calcolato dai dati ufficiali della lega, non da opinioni.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <Stat label="Partite" value={slate.games.length} sub={slate.label.toLowerCase()} />
              <Stat label="Squadre" value={teams.length} sub="EuroLeague" />
              <Stat
                label="Favorita più netta"
                value={top ? fmtPct(top.prob, 0) : "—"}
                sub={top?.favorite.abbr}
                tone="lime"
              />
              <Stat label="Modello" value="20 club" sub="regular season" />
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/analyst" className="btn btn-primary">
                Parla con l&apos;analista
              </Link>
              <Link href="/market" className="btn">
                Probabilità e quote eque
              </Link>
              <Link href="/picks" className="btn">
                Migliori bet
              </Link>
              <Link href="/builder" className="btn">
                Componi una multipla
              </Link>
              <Link href="/notte" className="btn">
                Risultati della notte
              </Link>
            </div>
          </div>
        </div>

        <Card className="relative flex flex-col justify-between overflow-hidden p-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="label">Pronostico del modello</div>
              <Chip tone="amber">10k sim</Chip>
            </div>
            {top ? (
              <>
                <div className="mt-4 text-2xl font-bold leading-tight text-white">
                  {top.favorite.shortName} favorita
                </div>
                <div className="mono mt-1 text-[0.7rem] text-fog">
                  {top.game.away.abbr} @ {top.game.home.abbr} · palla a due {fmtDateTime(top.game.date)}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <Stat label="Prob." value={fmtPct(top.prob, 1)} tone="lime" />
                  <Stat label="Quota equa" value={top.fair.toFixed(2)} />
                  <Stat label="Totale" value={top.proj.total.toFixed(0)} />
                </div>
                <p className="mt-3 text-[0.72rem] leading-relaxed text-white/50">
                  Proiezione {top.game.away.abbr} {top.proj.awayPts.toFixed(0)} – {top.proj.homePts.toFixed(0)}{" "}
                  {top.game.home.abbr}. La quota equa è 1/probabilità: non è un prezzo del book.
                </p>
                <Link href={`/game/${top.game.id}`} className="mt-3 inline-block text-[0.7rem] text-lime hover:text-orange-soft">
                  Apri il dossier →
                </Link>
              </>
            ) : (
              <Empty title="Nessuna partita in programma" hint="Il feed ufficiale si aggiorna ogni minuto." />
            )}
          </div>
          <div className="mt-4 rounded-xl border border-white/6 bg-black/20 px-3 py-2 text-[0.62rem] leading-relaxed text-white/35">
            Probabilità dalla simulazione Monte Carlo su dati ufficiali EuroLeague. Nessuna previsione è garantita.
          </div>
        </Card>
      </section>

      {/* leans */}
      <section className="mt-10">
        <SectionTitle
          kicker="Probabilità"
          title="Le partite con la favorita più netta"
          hint="Probabilità di vittoria dalla simulazione, con la quota equa corrispondente. Nessun feed pubblico espone le quote EuroLeague: il prezzo va verificato sul book."
          right={
            <Link href="/market" className="btn text-[0.75rem]">
              Tutte le partite →
            </Link>
          }
        />
        {leans.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {leans.slice(0, 4).map((row) => (
              <Link key={row.game.id} href={`/game/${row.game.id}`} className="group block">
                <Card className="h-full transition-colors group-hover:border-lime/35">
                  <div className="mono flex items-center justify-between text-[0.62rem] text-fog">
                    <span>
                      {row.game.away.abbr} @ {row.game.home.abbr}
                    </span>
                    <span>tot {row.proj.total.toFixed(0)}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <TeamLogo src={row.favorite.logo} alt={row.favorite.abbr} size={26} />
                    <span className="truncate text-[0.86rem] font-semibold text-white">{row.favorite.shortName}</span>
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-2">
                    <div>
                      <div className="mono text-2xl font-bold text-lime">{fmtPct(row.prob, 1)}</div>
                      <div className="text-[0.58rem] uppercase tracking-wider text-fog">probabilità</div>
                    </div>
                    <div className="text-right">
                      <div className="mono text-lg font-semibold text-white">{row.fair.toFixed(2)}</div>
                      <div className="text-[0.58rem] uppercase tracking-wider text-fog">quota equa</div>
                    </div>
                  </div>
                  <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-white/8">
                    <div className="bg-lime/80" style={{ width: `${row.sim.homeWinProb * 100}%` }} />
                    <div className="bg-cyan/60" style={{ width: `${row.sim.awayWinProb * 100}%` }} />
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <Empty title="Nessuna partita in programma" hint="Il feed si aggiorna ogni minuto." />
        )}
      </section>

      {analysis.playerProps.length > 0 && (
        <section className="mt-10">
          <SectionTitle
            kicker="Prestazioni giocatori"
            title="Le prop più probabili"
            hint="Proiezione, probabilità e quota equa. Sono stime del modello, non quote del book: solo linee tra 75% e 84% su almeno 5 gare. PRA = punti + rimbalzi + assist."
            right={
              <Link href="/market" className="btn text-[0.75rem]">
                Tutte le prop →
              </Link>
            }
          />
          <PlayerPerformanceList items={analysis.playerProps.slice(0, 2)} compact />
        </section>
      )}

      {/* slate */}
      <section className="mt-10">
        <SectionTitle
          kicker={slate.label}
          title="Il tabellone"
          hint="Probabilità, proiezione del punteggio e ritmo atteso per ogni partita. Clicca per il dossier completo."
        />
        {slate.games.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {slate.games.map((g) => (
              <GameCard
                key={g.id}
                game={g}
                home={analysis.metrics[g.home.id]}
                away={analysis.metrics[g.away.id]}
                projection={analysis.projections[g.id]}
                market={analysis.markets[g.id]}
                pick={analysis.picks.find((p) => p.gameId === g.id)}
              />
            ))}
          </div>
        ) : (
          <Empty title="Nessuna partita in programma" hint="Il feed si aggiorna ogni minuto." />
        )}
      </section>

      {/* standings + news */}
      <section className="mt-10 grid gap-5 lg:grid-cols-2">
        <div>
          <SectionTitle
            kicker="Classifica"
            title="La vetta della EuroLeague"
            hint="Vittorie, sconfitte e differenza canestri calcolate dai risultati ufficiali."
            right={
              <Link href="/teams" className="btn text-[0.72rem]">
                Tutte le squadre →
              </Link>
            }
          />
          <Card padded={false} className="overflow-hidden">
            {table.length ? (
              <ul className="divide-y divide-white/5">
                {table.map((row) => {
                  const team = byId[row.teamId];
                  return (
                    <li key={row.teamId}>
                      <Link href={`/team/${row.teamId}`} className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-white/[0.03]">
                        <span className="mono w-5 text-[0.68rem] text-white/30">{row.seed}</span>
                        <TeamLogo src={team?.logo} alt={team?.abbr ?? row.teamId} size={22} />
                        <span className="min-w-0 flex-1 truncate text-[0.8rem] font-medium text-white">
                          {team?.shortName ?? row.teamId}
                        </span>
                        <span className="mono text-[0.7rem] text-white/70">
                          {row.wins}-{row.losses}
                        </span>
                        <span className={`mono w-12 text-right text-[0.68rem] ${row.diff >= 0 ? "text-lime" : "text-rose"}`}>
                          {fmtSigned(row.diff)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="p-5">
                <Empty title="Classifica non disponibile" />
              </div>
            )}
          </Card>
        </div>

        <div>
          <SectionTitle kicker="Notizie" title="Segnali dal mondo EuroLeague" hint="Headline dal feed Eurohoops: contesto, non dati del modello." />
          <div className="space-y-2.5">
            {news.map((n) => (
              <a
                key={n.id}
                href={n.link ?? "#"}
                target="_blank"
                rel="noreferrer"
                className="card flex items-start gap-3 p-3.5 transition hover:border-white/20"
              >
                {n.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={n.image} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover" loading="lazy" />
                )}
                <div className="min-w-0">
                  <div className="line-clamp-2 text-[0.8rem] font-medium leading-snug text-white">{n.headline}</div>
                  <div className="mt-1 text-[0.62rem] text-fog">
                    {fmtDateTime(n.published)} · {n.byline ?? "Eurohoops"}
                  </div>
                </div>
              </a>
            ))}
            {!news.length && <Empty title="Nessuna notizia disponibile" />}
          </div>
        </div>
      </section>

      <div className="mt-8">
        <Callout tone="amber">
          <strong className="font-semibold">Come leggere i numeri.</strong> Il modello stima possessi, efficienza,
          forma, riposo e notizie, poi simula ogni partita 10.000 volte. La quota equa è 1/probabilità: indica quanto
          dovrebbe pagare un book senza margine. Le quote EuroLeague non sono disponibili nel feed: verifica il prezzo
          reale sul tuo operatore. Gioco vietato ai minori di 18 anni.
        </Callout>
      </div>
    </main>
  );
}
