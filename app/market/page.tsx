import Link from "next/link";
import { getSlate } from "@/lib/euroleague";
import { analyzeSlate } from "@/lib/game";
import { fmtPct, fmtSigned } from "@/lib/format";
import { PlayerPerformanceList } from "@/components/player-props";
import { SourceLinkList } from "@/components/sources";
import { Callout, Card, Chip, Empty, SectionTitle, Stat, TeamLogo } from "@/components/ui";

export const revalidate = 60;

export const metadata = {
  title: "Probabilità e quote eque · CourtVision AI",
  description:
    "Probabilità di vittoria del modello EuroLeague, proiezioni del punteggio e quote eque: nessun prezzo del book viene inventato.",
};

const fair = (probability: number) => (1 / Math.max(0.001, Math.min(0.999, probability))).toFixed(2);

export default async function MarketPage() {
  const slate = await getSlate();
  const analysis = await analyzeSlate(slate.games, slate.date, slate.label);

  const rows = slate.games
    .map((game) => {
      const projection = analysis.projections[game.id];
      const simulation = analysis.simulations[game.id];
      if (!projection || !simulation) return null;
      return { game, projection, simulation };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .sort((a, b) => Math.max(b.simulation.homeWinProb, b.simulation.awayWinProb) - Math.max(a.simulation.homeWinProb, a.simulation.awayWinProb));

  const strongest = rows[0];
  const averageFavorite = rows.length
    ? rows.reduce((sum, row) => sum + Math.max(row.simulation.homeWinProb, row.simulation.awayWinProb), 0) / rows.length
    : 0;

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Probabilità · {slate.label}</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">Quote eque, non quote del book</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">
            L&apos;EuroLeague non espone un feed pubblico delle quote. Qui trovi la probabilità del modello e la quota
            equa corrispondente (1 / probabilità): è il prezzo sotto il quale una giocata non ha senso, non un prezzo
            offerto da un operatore.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Partite" value={slate.games.length} />
          <Stat label="Favorita media" value={fmtPct(averageFavorite, 0)} tone="lime" />
          <Stat label="Prop modello" value={analysis.playerProps.length} tone="cyan" />
        </div>
      </div>

      <section className="mt-8">
        <SectionTitle kicker="Focus" title="La favorita più netta del giorno" />
        {strongest ? (
          <Card className="relative overflow-hidden">
            <div className="relative grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
              <div className="flex items-center gap-3">
                <TeamLogo src={strongest.game.home.logo} alt={strongest.game.home.abbr} size={44} />
                <div>
                  <div className="label">Casa</div>
                  <div className="text-lg font-bold text-white">{strongest.game.home.shortName}</div>
                  <div className="mono text-[0.68rem] text-fog">
                    {strongest.game.home.records.overall ?? "—"} · {fmtPct(strongest.simulation.homeWinProb, 1)}
                  </div>
                </div>
              </div>
              <div className="text-center">
                <div className="mono text-[0.6rem] uppercase tracking-[0.2em] text-fog">proiezione</div>
                <div className="mono mt-1 text-2xl font-bold text-white">
                  {strongest.projection.homePts.toFixed(0)} – {strongest.projection.awayPts.toFixed(0)}
                </div>
                <div className="mono mt-1 text-[0.66rem] text-lime">tot {strongest.projection.total.toFixed(1)}</div>
              </div>
              <div className="flex items-center gap-3 sm:flex-row-reverse sm:text-right">
                <TeamLogo src={strongest.game.away.logo} alt={strongest.game.away.abbr} size={44} />
                <div>
                  <div className="label">Trasferta</div>
                  <div className="text-lg font-bold text-white">{strongest.game.away.shortName}</div>
                  <div className="mono text-[0.68rem] text-fog">
                    {strongest.game.away.records.overall ?? "—"} · {fmtPct(strongest.simulation.awayWinProb, 1)}
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Casa vince" value={fmtPct(strongest.simulation.homeWinProb, 1)} tone="lime" />
              <Stat label="Quota equa casa" value={fair(strongest.simulation.homeWinProb)} />
              <Stat label="Ospite vince" value={fmtPct(strongest.simulation.awayWinProb, 1)} tone="cyan" />
              <Stat label="Quota equa ospite" value={fair(strongest.simulation.awayWinProb)} />
            </div>
            <Link href={`/game/${strongest.game.id}`} className="mt-3 inline-block text-[0.7rem] text-lime hover:text-orange-soft">
              Apri il dossier completo →
            </Link>
          </Card>
        ) : (
          <Empty title="Nessuna partita in programma" />
        )}
      </section>

      <section className="mt-10">
        <SectionTitle
          kicker="Tabellone"
          title="Modello vs quota equa"
          right={
            <Link href="/picks" className="btn text-[0.75rem]">
              Totali, handicap e migliori →
            </Link>
          }
          hint="Probabilità = simulazione Monte Carlo su dati ufficiali. Quota equa = 1 / probabilità, senza margine. Il prezzo reale del book va verificato a parte."
        />
        <Card padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left">
              <thead>
                <tr className="border-b border-white/8 text-[0.58rem] uppercase tracking-wider text-fog">
                  <th className="px-4 py-2.5 font-medium">Partita</th>
                  <th className="px-4 py-2.5 text-right font-medium">Casa</th>
                  <th className="px-4 py-2.5 text-right font-medium">Ospite</th>
                  <th className="px-4 py-2.5 text-right font-medium">Proiezione</th>
                  <th className="px-4 py-2.5 text-right font-medium">Totale</th>
                  <th className="px-4 py-2.5 text-right font-medium">Quota equa casa</th>
                  <th className="px-4 py-2.5 text-right font-medium">Quota equa ospite</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {rows.map(({ game, projection, simulation }) => (
                  <tr key={game.id} className="transition hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <Link href={`/game/${game.id}`} className="mono text-[0.72rem] text-white/85 hover:text-lime">
                        {game.away.abbr} @ {game.home.abbr}
                      </Link>
                      <div className="text-[0.58rem] text-white/30">round {game.round ?? "—"}</div>
                    </td>
                    <td className="mono px-4 py-3 text-right text-[0.72rem] text-white">
                      {fmtPct(simulation.homeWinProb, 1)}
                    </td>
                    <td className="mono px-4 py-3 text-right text-[0.72rem] text-white">
                      {fmtPct(simulation.awayWinProb, 1)}
                    </td>
                    <td className="mono px-4 py-3 text-right text-[0.7rem] text-fog">
                      {projection.awayPts.toFixed(0)}–{projection.homePts.toFixed(0)}
                    </td>
                    <td className="mono px-4 py-3 text-right text-[0.7rem] text-fog">{projection.total.toFixed(1)}</td>
                    <td className="mono px-4 py-3 text-right text-[0.75rem] font-semibold text-lime">
                      {fair(simulation.homeWinProb)}
                    </td>
                    <td className="mono px-4 py-3 text-right text-[0.75rem] font-semibold text-cyan">
                      {fair(simulation.awayWinProb)}
                    </td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[0.78rem] text-fog">
                      Nessuna partita disponibile nel feed ufficiale.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      <section className="mt-10">
        <SectionTitle
          kicker="Prestazioni giocatori"
          title="Le linee più probabili del tabellone"
          hint="Una selezione per partita, solo con probabilità di modello tra 75% e 84% e almeno 5 gare. Proiezione, probabilità e quota equa sono stime: PRA = punti + rimbalzi + assist. Non sono quote del book."
          right={
            <Link href="/builder" className="btn text-[0.75rem]">
              Componi una multipla →
            </Link>
          }
        />
        <PlayerPerformanceList items={analysis.playerProps} />
        <div className="mt-3">
          <Callout tone="cyan">
            <strong className="font-semibold">Come leggerle.</strong> Punti, rimbalzi, assist e PRA sono stimati da medie
            stagionali, difesa avversaria e ritmo atteso. La &quot;proiezione&quot; è la media attesa, non una certezza.
            La quota equa è 1/probabilità; la quota minima è il prezzo che serve per un EV del 3%. Se il book offre meno,
            non c&apos;è valore secondo il modello.
          </Callout>
        </div>
      </section>

      <section className="mt-10">
        <SectionTitle kicker="Dossier" title="Riepilogo per partita" hint="Proiezione, distribuzione simulata e quota equa della favorita." />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ game, projection, simulation }) => {
            const favoriteProb = Math.max(simulation.homeWinProb, simulation.awayWinProb);
            const favorite = simulation.homeWinProb >= simulation.awayWinProb ? game.home : game.away;
            return (
              <Card key={game.id} className="flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="mono text-[0.68rem] text-fog">
                      {game.away.abbr} @ {game.home.abbr}
                    </span>
                    <Chip tone="neutral">round {game.round ?? "—"}</Chip>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <TeamLogo src={favorite.logo} alt={favorite.abbr} size={26} />
                    <span className="text-sm font-semibold text-white">{favorite.shortName}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    <Stat label="Favorita" value={fmtPct(favoriteProb, 1)} tone="lime" />
                    <Stat label="Quota equa" value={fair(favoriteProb)} />
                    <Stat label="Margine" value={fmtSigned(projection.margin)} />
                  </div>
                  <div className="mono mt-2 flex items-center justify-between text-[0.65rem] text-fog">
                    <span>
                      Proiezione {projection.awayPts.toFixed(0)}-{projection.homePts.toFixed(0)}
                    </span>
                    <span>{simulation.iterations.toLocaleString("it-IT")} sim.</span>
                  </div>
                </div>
                <Link href={`/game/${game.id}`} className="mt-3 inline-block border-t border-white/6 pt-2.5 text-[0.65rem] text-white/45 hover:text-lime">
                  Apri il dossier completo →
                </Link>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="mt-10 grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="label">Metodologia</div>
          <ul className="mt-2 space-y-2 text-[0.72rem] leading-relaxed text-white/55">
            <li>• Rating per 100 possessi calcolati da FGA, FTA, ORB e TOV della stagione EuroLeague.</li>
            <li>• Forma recente, split casa/trasferta, riposo e notizie Eurohoops entrano come aggiustamenti piccoli e tracciati.</li>
            <li>• Il match viene simulato 10.000 volte con seed deterministico: stesso input, stesso output.</li>
            <li>• La quota equa è 1/probabilità: è il riferimento neutro, non un prezzo del book.</li>
            <li>• Le quote EuroLeague non sono pubblicate in un feed: il sito non inventa prezzi né margini.</li>
            <li>• Prop giocatori: media stagionale aggiustata per difesa avversaria e ritmo, probabilità 75–84%, una linea per giocatore.</li>
          </ul>
        </Card>
        <Card>
          <div className="label">Cosa guardare prima di giocare</div>
          <ul className="mt-2 space-y-2 text-[0.72rem] leading-relaxed text-white/55">
            <li>• Confronta la quota equa con il prezzo reale: se il book paga meno, il modello non vede valore.</li>
            <li>• Un margine del book del 5-7% è normale: il prezzo deve battere la quota minima, non solo la probabilità.</li>
            <li>• Controlla le condizioni dei roster: EuroLeague non pubblica un injury report strutturato.</li>
            <li>• Il formato europeo include la puntata: 2.50 su 10€ restituisce 25€.</li>
            <li>• Non correlare più giocate sulla stessa partita: condividono ritmo e risultato.</li>
          </ul>
        </Card>
      </section>

      <section id="fonti" className="mt-10 scroll-mt-28">
        <SectionTitle
          kicker="Fonti & metodo"
          title="Dati tracciabili, nessun prezzo inventato"
          hint="Le fonti esterne sono link di approfondimento e non alimentano il modello."
          right={
            <Link href="/fonti" className="btn text-[0.72rem]">
              Tutte le fonti →
            </Link>
          }
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <SourceLinkList />
          <Card>
            <div className="label">Perché non vedi le quote</div>
            <p className="mt-2 text-[0.72rem] leading-relaxed text-white/55">
              EuroLeague Basketball non pubblica un feed delle quote e gli operatori non espongono API aperte. Per non
              mostrare numeri finti, il sito pubblica solo probabilità e quote eque calcolate dal modello. Il prezzo del
              tuo book resta l&apos;unico dato di mercato affidabile.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Chip tone="lime">quote eque</Chip>
              <Chip tone="neutral">10.000 simulazioni</Chip>
              <Chip tone="neutral">nessun dato inventato</Chip>
            </div>
          </Card>
        </div>
      </section>

      <div className="mt-6">
        <Callout tone="amber">
          <strong className="font-semibold">Nessuna garanzia.</strong> Queste sono stime statistiche, non previsioni
          garantite. Il modello può battere il mercato solo sul lungo periodo e solo se rispetti il bankroll. Non
          piazziamo scommesse e non siamo affiliati ad alcun operatore. Gioco vietato ai minori di 18 anni.
        </Callout>
      </div>
    </main>
  );
}
