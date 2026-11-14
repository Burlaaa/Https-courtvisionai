import Link from "next/link";
import { getSlate } from "@/nba/lib/espn";
import { analyzeSlate } from "@/nba/lib/game";
import { fmtOdds, fmtPct, fmtSigned } from "@/nba/lib/format";
import { PickCard } from "@/nba/components/bet-card";
import { Bet365Button } from "@/nba/components/bet365-button";
import { bet365Url } from "@/nba/lib/bet365";
import { PlayerPerformanceList } from "@/nba/components/player-props";
import { OddsExplainer, SourceLinkList, TipsterLinkList } from "@/nba/components/sources";
import { Callout, Card, Chip, Empty, SectionTitle, Stat } from "@/nba/components/ui";

export const dynamic = "force-dynamic";

export default async function MarketPage() {
  const slate = await getSlate();
  const analysis = await analyzeSlate(slate.games, slate.date, slate.label);

  const top = analysis.picks.slice(0, 3);
  const perGame = slate.games.map((g) => ({
    game: g,
    projection: analysis.projections[g.id],
    market: analysis.markets[g.id],
    simulation: analysis.simulations[g.id],
    picks: analysis.picks.filter((p) => p.gameId === g.id),
  }));

  const avgEdge = analysis.picks.length
    ? analysis.picks.reduce((s, p) => s + p.ev, 0) / analysis.picks.length
    : 0;

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Mercato · {slate.label}</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">Value board</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">
            Ogni linea della giornata confrontata con la probabilità del modello, in quote europee. Il valore nasce
            quando il prezzo del book è più generoso della nostra stima, al netto del margine. Le prestazioni giocatori
            sono stime del modello, separate dai pick con EV del book.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Partite" value={slate.games.length} />
          <Stat label="Pick" value={analysis.picks.length} tone="lime" />
          <Stat label="Edge medio" value={`${fmtSigned(avgEdge * 100, 1)}%`} tone="cyan" />
        </div>
      </div>

      <section className="mt-8">
        <SectionTitle kicker="Top value" title="Le tre giocate con più margine" />
        {top.length ? (
          <div className="grid gap-3 md:grid-cols-3">
            {top.map((p) => (
              <PickCard key={`${p.gameId}-${p.label}`} pick={p} />
            ))}
          </div>
        ) : (
          <Empty title="Nessun edge oggi" hint="Il mercato è allineato al modello su tutte le partite." />
        )}
      </section>

      <section className="mt-10">
        <SectionTitle
          kicker="Prestazioni giocatori"
          title="Le linee più sicure del tabellone"
          hint="Una selezione per partita, solo con probabilità di modello tra 75% e 84%, almeno 5 gare e nessun infortunio aperto. Proiezione, probabilità e verdetto condizionato sono stime: PRA = punti + rimbalzi + assist. Non sono quote del book."
          right={
            <Link href="/nba/builder" className="btn text-[0.75rem]">
              Crea la tua bet →
            </Link>
          }
        />
        <PlayerPerformanceList items={analysis.playerProps} />
        <div className="mt-3">
          <Callout tone="cyan">
            <strong className="font-semibold">Come leggerle.</strong> Punti, rimbalzi, assist e PRA sono stimati da
            medie stagionali, difesa avversaria e ritmo atteso. La &quot;proiezione&quot; è la media attesa, non una
            certezza. Il feed ESPN non espone le quote prop: la &quot;quota equa&quot; è 1/probabilità e la quota minima
            è il prezzo che serve per un EV del 3%. Se il book offre meno, non c&apos;è valore secondo il modello.
          </Callout>
        </div>
      </section>

      <section className="mt-10">
        <SectionTitle
          kicker="Tutte le linee"
          title="Confronto modello vs mercato"
          hint="Probabilità = stima del modello. Implicita = quota convertita al netto del vig. EV = valore atteso su 1 unità."
        />
        <Card padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] text-left">
              <thead>
                <tr className="border-b border-white/8 text-[0.58rem] uppercase tracking-wider text-fog">
                  <th className="px-4 py-2.5 font-medium">Partita</th>
                  <th className="px-4 py-2.5 font-medium">Giocata</th>
                  <th className="px-4 py-2.5 text-right font-medium">Quota EU</th>
                  <th className="px-4 py-2.5 text-right font-medium">Prob.</th>
                  <th className="px-4 py-2.5 text-right font-medium">Implicita</th>
                  <th className="px-4 py-2.5 text-right font-medium">EV</th>
                  <th className="px-4 py-2.5 text-right font-medium">Stake</th>
                  <th className="px-4 py-2.5 text-right font-medium">Conf.</th>
                  <th className="px-4 py-2.5 text-right font-medium">Book</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {analysis.picks.map((p, i) => (
                  <tr key={`${p.gameId}-${p.label}-${i}`} className="transition hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <Link href={`/nba/game/${p.gameId}`} className="mono text-[0.72rem] text-white/80 hover:text-lime">
                        {p.gameLabel}
                      </Link>
                      <div className="text-[0.58rem] text-white/25">{p.provider}</div>
                    </td>
                    <td className="px-4 py-3 text-[0.78rem] font-medium text-white">{p.label}</td>
                    <td className="mono px-4 py-3 text-right text-[0.72rem] text-white/70">
                      {fmtOdds(p.american)}
                    </td>
                    <td className="mono px-4 py-3 text-right text-[0.72rem] text-white">{fmtPct(p.prob, 1)}</td>
                    <td className="mono px-4 py-3 text-right text-[0.72rem] text-fog">{fmtPct(p.implied, 1)}</td>
                    <td className="mono px-4 py-3 text-right text-[0.75rem] font-semibold text-lime">
                      +{(p.ev * 100).toFixed(1)}%
                    </td>
                    <td className="mono px-4 py-3 text-right text-[0.72rem] text-white/70">{p.stake}%</td>
                    <td className="px-4 py-3 text-right">
                      <Chip tone={p.confidence >= 70 ? "lime" : p.confidence >= 55 ? "cyan" : "neutral"}>
                        {p.confidence}
                      </Chip>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Bet365Button
                        href={bet365Url()}
                        label={p.label}
                        gameLabel={p.gameLabel}
                        odds={fmtOdds(p.american)}
                        compact
                      />
                    </td>
                  </tr>
                ))}
                {!analysis.picks.length && (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-[0.78rem] text-fog">
                      Nessuna linea con EV positivo: il modello non trova spazio contro il mercato.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      <section className="mt-10">
        <SectionTitle kicker="Dossier" title="Riepilogo per partita" hint="Linea principale, proiezione e miglior giocata disponibile." />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {perGame.map(({ game, projection, market, simulation, picks }) => (
            <Card key={game.id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="mono text-[0.68rem] text-fog">
                    {game.away.abbr} @ {game.home.abbr}
                  </span>
                  <Chip tone="neutral">{market?.provider ?? "no odds"}</Chip>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-white">
                    {game.away.shortName} <span className="text-white/25">vs</span> {game.home.shortName}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <Stat label="Spread" value={market?.homeSpread !== undefined ? `${market.homeSpread > 0 ? "+" : ""}${market.homeSpread}` : "—"} />
                  <Stat label="Totale" value={market?.total ?? "—"} />
                  <Stat label="Casa sim." value={simulation ? `${(simulation.homeWinProb * 100).toFixed(0)}%` : "—"} tone="lime" />
                </div>
                <div className="mt-2 flex items-center justify-between mono text-[0.65rem] text-fog">
                  <span>Proiezione {projection ? `${projection.awayPts.toFixed(0)}-${projection.homePts.toFixed(0)}` : "—"}</span>
                  <span>{simulation ? `${simulation.iterations.toLocaleString("it-IT")} sim.` : "—"}</span>
                </div>
              </div>
              <div className="mt-3 border-t border-white/6 pt-2.5">
                {picks.length ? (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[0.72rem] font-medium text-lime">{picks[0].label}</span>
                      <span className="mono shrink-0 pl-2 text-[0.66rem] text-white/60">EV +{(picks[0].ev * 100).toFixed(1)}%</span>
                    </div>
                    <Bet365Button
                      href={bet365Url()}
                      label={picks[0].label}
                      gameLabel={picks[0].gameLabel}
                      odds={fmtOdds(picks[0].american)}
                      compact
                    />
                  </div>
                ) : (
                  <span className="text-[0.66rem] text-white/35">Nessun edge su questa partita</span>
                )}
                <Link href={`/nba/game/${game.id}`} className="mt-2 inline-block text-[0.65rem] text-white/45 hover:text-lime">
                  Apri il dossier completo →
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-10 grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="label">Metodologia</div>
          <ul className="mt-2 space-y-2 text-[0.72rem] leading-relaxed text-white/55">
            <li>• Rating per 100 possessi calcolati da FGA, FTA, ORB e TOV della stagione.</li>
            <li>• Forma recente, split casa/trasferta, riposo, infortuni e notizie ESPN entrano come aggiustamenti piccoli e tracciati.</li>
            <li>• Il match viene simulato 10.000 volte; spread, totale e moneyline usano le frequenze simulate.</li>
            <li>• Il margine grezzo resta ancorato alla linea di mercato, quindi gli edge sono prudenti.</li>
            <li>• EV = probabilità × quota decimale − 1, con probabilità implicita depurata dal vig.</li>
            <li>• Tutte le quote sono convertite in formato europeo: 2.50 significa 25€ di ritorno su 10€.</li>
            <li>• Stake = Kelly frazionato al 20%, tetto al 3% del bankroll.</li>
            <li>• Prop giocatori: media stagionale aggiustata per difesa avversaria e ritmo, probabilità 75–84%, una linea per giocatore.</li>
            <li>• Le quote prop del book non sono disponibili: quota equa e quota minima sono stime, non prezzi reali.</li>
            <li>• Bet365 non ha un&apos;API pubblica: il pulsante apre il sito, non sincronizza le sue quote.</li>
          </ul>
        </Card>
        <Card>
          <div className="label">Cosa guardare prima di giocare</div>
          <ul className="mt-2 space-y-2 text-[0.72rem] leading-relaxed text-white/55">
            <li>• Le quote si muovono: il prezzo che vedi qui può non essere più disponibile.</li>
            <li>• Controlla l&apos;injury report aggiornato prima del tip-off.</li>
            <li>• Un EV sotto il 2% è rumore: meglio passare.</li>
            <li>• La quota europea include la puntata: non confonderla con il profitto netto.</li>
            <li>• Evita di correlare più giocate sulla stessa partita in modo aggressivo.</li>
            <li>• Apri Bet365 solo per verificare la quota: il feed non è un prezzo Bet365 in tempo reale.</li>
          </ul>
        </Card>
      </section>

      <section id="fonti" className="mt-10 scroll-mt-28">
        <SectionTitle
          kicker="Fonti & metodo"
          title="Dati tracciabili, quote europee e tipster"
          hint="Le fonti esterne sono link di approfondimento: non alimentano il modello. Le quote sono sempre decimali."
          right={
            <Link href="/nba/fonti" className="btn text-[0.72rem]">
              Tutte le fonti →
            </Link>
          }
        />
        <div className="grid gap-4 lg:grid-cols-3">
          <OddsExplainer />
          <SourceLinkList />
          <TipsterLinkList />
        </div>
      </section>

      <div className="mt-6">
        <Callout tone="amber">
          <strong className="font-semibold">Nessuna garanzia.</strong> Queste sono stime statistiche, non previsioni
          garantite. Il modello può battere il mercato solo sul lungo periodo e solo se rispetti il bankroll. Il pulsante
          Bet365 è un link esterno: non piazziamo scommesse e non siamo affiliati al book. Gioco vietato ai minori di 18
          anni.
        </Callout>
      </div>
    </main>
  );
}
