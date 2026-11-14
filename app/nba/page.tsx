import Link from "next/link";
import { getInjuries, getNews, getSlate } from "@/nba/lib/espn";
import { analyzeSlate } from "@/nba/lib/game";
import { fmtDateTime, fmtOdds, fmtPct, fmtSigned } from "@/nba/lib/format";
import { GameCard } from "@/nba/components/game-card";
import { PickCard } from "@/nba/components/bet-card";
import { PlayerPerformanceList } from "@/nba/components/player-props";
import { Bet365Button } from "@/nba/components/bet365-button";
import { bet365Url } from "@/nba/lib/bet365";
import { Callout, Card, Chip, Empty, SectionTitle, Stat, TeamLogo } from "@/nba/components/ui";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const slate = await getSlate();
  const analysis = await analyzeSlate(slate.games, slate.date, slate.label);
  const injuries = await getInjuries();
  const news = await getNews(6);

  const topPicks = analysis.picks
    .filter((p, i, arr) => arr.findIndex((x) => x.gameId === p.gameId) === i)
    .slice(0, 4);

  const hero = analysis.picks[0];
  const strong = analysis.picks.filter((p) => p.ev > 0.03).length;
  const notableInjuries = injuries
    .filter((i) => /out|doubtful|questionable|day-to-day/i.test(i.status))
    .slice(0, 7);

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
              <Chip tone="violet">10.000 simulazioni · quote · contratti</Chip>
              <Chip tone="neutral">{slate.label}</Chip>
            </div>
            <h1 className="mt-5 max-w-[18ch] text-4xl font-bold leading-[1.02] tracking-tight text-white sm:text-5xl">
              Ogni numero, <span className="text-lime">prima</span> della palla a due.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/55">
              Analista IA per l&apos;NBA: stile di gioco, efficienza per possesso, heat map dei tiri reali, infortuni,
              contratti e valore atteso sulle quote. Tutto calcolato dai dati di oggi, non da opinioni.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <Stat label="Partite" value={slate.games.length} sub={slate.label.toLowerCase()} />
              <Stat label="Pick con EV>3%" value={strong} tone="lime" />
              <Stat
                label="Edge medio"
                value={
                  analysis.picks.length
                    ? `${fmtSigned(
                        (analysis.picks.reduce((s, p) => s + p.ev, 0) / analysis.picks.length) * 100,
                        1,
                      )}%`
                    : "—"
                }
                tone="cyan"
              />
              <Stat label="Infermeria" value={notableInjuries.length} sub="fuori o in dubbio" />
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/nba/analyst" className="btn btn-primary">
                Parla con l&apos;analista
              </Link>
              <Link href="/nba/market" className="btn">
                Value board completo
              </Link>
              <Link href="/nba/builder" className="btn">
                Crea la tua bet
              </Link>
              <Link href="/nba/notte" className="btn">
                Risultati della notte
              </Link>
            </div>
          </div>
        </div>

        <Card className="relative flex flex-col justify-between overflow-hidden p-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="label">Best bet del giorno</div>
              <Chip tone="amber">10k sim</Chip>
            </div>
            {hero ? (
              <>
                <div className="mt-4 text-2xl font-bold leading-tight text-white">{hero.label}</div>
                <div className="mono mt-1 text-[0.7rem] text-fog">
                  {hero.gameLabel} · quota europea {fmtOdds(hero.american)} · {hero.provider}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <Stat label="Prob." value={fmtPct(hero.prob, 0)} tone="lime" />
                  <Stat label="EV" value={`+${(hero.ev * 100).toFixed(1)}%`} tone="lime" />
                  <Stat label="Stake" value={`${hero.stake}%`} />
                </div>
                <p className="mt-3 text-[0.72rem] leading-relaxed text-white/50">{hero.rationale}</p>
                <Bet365Button
                  href={bet365Url()}
                  label={hero.label}
                  gameLabel={hero.gameLabel}
                  odds={fmtOdds(hero.american)}
                  compact
                />
              </>
            ) : (
              <Empty title="Nessun edge rilevante" hint="Il mercato è allineato al modello: oggi non forziamo." />
            )}
          </div>
          <div className="mt-4 rounded-xl border border-white/6 bg-black/20 px-3 py-2 text-[0.62rem] leading-relaxed text-white/35">
            Probabilità dalla simulazione Monte Carlo, EV calcolato sul no-vig (margine del book rimosso), stake con
            Kelly frazionato al 20% e tetto al 3%. Nessuna previsione è garantita.
          </div>
        </Card>
      </section>

      {/* value board */}
      <section className="mt-10">
        <SectionTitle
          kicker="Value board"
          title="Le linee dove il modello vede vantaggio"
          hint="Una selezione per partita, ordinate per valore atteso. Se l'EV è sotto il 2% non c'è edge reale."
          right={
            <Link href="/nba/market" className="btn text-[0.75rem]">
              Tutte le quote →
            </Link>
          }
        />
        {topPicks.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {topPicks.map((p) => (
              <PickCard key={`${p.gameId}-${p.label}`} pick={p} compact />
            ))}
          </div>
        ) : (
          <Empty title="Nessuna bet con EV positivo" hint="Quote non disponibili o mercato troppo efficiente." />
        )}
      </section>

      {analysis.playerProps.length > 0 && (
        <section className="mt-10">
          <SectionTitle
            kicker="Prestazioni giocatori"
            title="Le prop più sicure"
            hint="Proiezione, probabilità e verdetto condizionato. Sono stime del modello, non quote del book: solo linee tra 75% e 84% su almeno 5 gare. PRA = punti + rimbalzi + assist."
            right={
              <Link href="/nba/market" className="btn text-[0.75rem]">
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
          hint="Probabilità, proiezione del punteggio e linea di mercato per ogni partita. Clicca per il dossier completo."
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

      {/* injuries + news */}
      <section className="mt-10 grid gap-5 lg:grid-cols-2">
        <div>
          <SectionTitle kicker="Infermeria" title="Chi manca stasera" hint="Status dal report ESPN, aggiornato in tempo reale." />
          <Card padded={false} className="overflow-hidden">
            {notableInjuries.length ? (
              <ul className="divide-y divide-white/5">
                {notableInjuries.map((i) => (
                  <li key={`${i.athleteId}-${i.teamId}`} className="flex items-center gap-3 px-4 py-3">
                    <TeamLogo src={i.teamLogo} alt={i.teamAbbr} size={24} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[0.82rem] font-medium text-white">{i.name}</div>
                      <div className="mono text-[0.62rem] text-fog">
                        {i.teamAbbr} · {i.position ?? "—"} {i.comment ? `· ${i.comment.slice(0, 48)}` : ""}
                      </div>
                    </div>
                    <Chip tone={i.status.toLowerCase().includes("out") ? "rose" : "amber"}>{i.status}</Chip>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-5">
                <Empty title="Nessun infortunio rilevante" />
              </div>
            )}
          </Card>
        </div>

        <div>
          <SectionTitle kicker="Notizie" title="Segnali dal mondo NBA" hint="Headline ESPN: contesto per le scelte di mercato." />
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
                  <div className="mt-1 text-[0.62rem] text-fog">{fmtDateTime(n.published)}</div>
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
          forma, riposo, infortuni e notizie, poi simula ogni partita 10.000 volte. L&apos;EV confronta la frequenza
          simulata con la quota reale al netto del vig. Un EV del 3% non significa “vincerà”: significa che, ripetuto
          molte volte, quel prezzo è conveniente. Il pulsante Bet365 è un link esterno: le quote mostrate non sono
          sincronizzate da Bet365.
        </Callout>
      </div>
    </main>
  );
}
