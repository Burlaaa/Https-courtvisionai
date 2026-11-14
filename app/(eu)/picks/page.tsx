import Link from "next/link";
import { getSlate } from "@/lib/euroleague";
import { analyzeSlate } from "@/lib/game";
import { buildBetBoard, type BetOffer } from "@/lib/bets";
import { BetAnalyzer } from "@/components/bet-analyzer";
import { Callout, Card, Chip, Empty, SectionTitle, Stat } from "@/components/ui";

export const revalidate = 60;

export const metadata = {
  title: "Migliori bet · CourtVision AI",
  description:
    "Le migliori giocate del modello EuroLeague su esito, totali, handicap, scarto e prop giocatori, con quota equa e analizzatore della quota del book.",
};

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

function OfferCard({ offer }: { offer: BetOffer }) {
  return (
    <Link href={`/game/${offer.gameId}`} className="group block">
      <Card className="h-full transition group-hover:border-lime/30">
        <div className="flex items-center justify-between gap-2">
          <Chip tone="neutral">{offer.marketLabel}</Chip>
          <Chip tone={offer.rating === "Forte" ? "lime" : offer.rating === "Solido" ? "cyan" : "neutral"}>
            {offer.rating}
          </Chip>
        </div>
        <div className="mt-2 text-[0.92rem] font-semibold leading-snug text-white">{offer.label}</div>
        <div className="mono mt-0.5 text-[0.58rem] text-fog">{offer.gameLabel}</div>
        <div className="mt-3 flex items-end justify-between">
          <div>
            <div className="label text-[0.5rem]">Probabilità</div>
            <div className="mono text-2xl font-bold text-lime">{pct(offer.probability)}</div>
          </div>
          <div className="text-right">
            <div className="label text-[0.5rem]">Quota equa</div>
            <div className="mono text-xl font-bold text-white">{offer.fairOdds.toFixed(2)}</div>
          </div>
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/8">
          <div className="h-full rounded-full bg-lime" style={{ width: `${offer.confidence}%` }} />
        </div>
        <div className="mono mt-1 text-[0.55rem] text-white/30">confidenza modello {offer.confidence}/100</div>
        <p className="mt-2 line-clamp-3 text-[0.62rem] leading-relaxed text-white/40">{offer.rationale}</p>
      </Card>
    </Link>
  );
}

export default async function PicksPage() {
  const slate = await getSlate();
  const analysis = await analyzeSlate(slate.games, slate.date, slate.label);
  const board = buildBetBoard(slate.games, analysis.projections, analysis.simulations, analysis.playerProps);

  const markets = new Set(board.offers.map((o) => o.market)).size;
  const strongest = board.best[0];

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Migliori bet · {slate.label}</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">Tutte le giocate del modello</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">
            Esito finale, over/under, handicap, scarto di vittoria e prop giocatori dalla simulazione Monte Carlo su dati
            ufficiali EuroLeague. Per ogni esito pubblichiamo probabilità e quota equa: le quote del book le inserisci tu
            nell&apos;analizzatore.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Partite" value={slate.games.length} />
          <Stat label="Esiti" value={board.offers.length} />
          <Stat label="Mercati" value={markets} />
          <Stat label="Prop" value={board.totalProps} tone="lime" />
        </div>
      </div>

      <section className="mt-7">
        <SectionTitle
          kicker="Top del giorno"
          title="Le più solide secondo il modello"
          hint="Una giocata per mercato e partita, ordinate per confidenza del modello. La confidenza misura la distanza dal 50%, non un rendimento garantito."
        />
        {board.best.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {board.best.map((offer) => (
              <OfferCard key={offer.id} offer={offer} />
            ))}
          </div>
        ) : (
          <Empty title="Nessuna giocata sopra soglia" hint="Con queste proiezioni il modello non isola esiti abbastanza netti." />
        )}
        {strongest && (
          <p className="mt-2 text-[0.62rem] text-white/30">
            In cima: {strongest.label} ({strongest.gameLabel}) al {pct(strongest.probability)}. Quota equa{" "}
            {strongest.fairOdds.toFixed(2)}.
          </p>
        )}
      </section>

      <section className="mt-8">
        <BetAnalyzer offers={board.offers.filter((o) => o.market !== "margin")} />
      </section>

      <section id="esito" className="mt-9 scroll-mt-24">
        <SectionTitle kicker="1X2" title="Esito finale" hint="Probabilità di vittoria e quota equa per casa e trasferta." />
        <Card padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-white/8 text-[0.55rem] uppercase tracking-wider text-fog">
                  <th className="px-4 py-2.5 font-medium">Partita</th>
                  <th className="px-3 py-2.5 text-right font-medium">Casa</th>
                  <th className="px-3 py-2.5 text-right font-medium">Quota equa</th>
                  <th className="px-3 py-2.5 text-right font-medium">Ospite</th>
                  <th className="px-3 py-2.5 text-right font-medium">Quota equa</th>
                  <th className="px-3 py-2.5 text-right font-medium">Favorita</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {board.byGame.map(({ game }) => {
                  const home = board.offers.find((o) => o.id === `${game.id}-ml-home`);
                  const away = board.offers.find((o) => o.id === `${game.id}-ml-away`);
                  if (!home || !away) return null;
                  const fav = home.probability >= away.probability ? game.home : game.away;
                  return (
                    <tr key={game.id} className="transition hover:bg-white/[0.02]">
                      <td className="px-4 py-2.5">
                        <Link href={`/game/${game.id}`} className="text-[0.74rem] font-medium text-white hover:text-lime">
                          {game.away.abbr} @ {game.home.abbr}
                        </Link>
                      </td>
                      <td className="mono px-3 py-2.5 text-right text-[0.72rem] text-white/80">{pct(home.probability)}</td>
                      <td className="mono px-3 py-2.5 text-right text-[0.72rem] text-lime">{home.fairOdds.toFixed(2)}</td>
                      <td className="mono px-3 py-2.5 text-right text-[0.72rem] text-white/80">{pct(away.probability)}</td>
                      <td className="mono px-3 py-2.5 text-right text-[0.72rem] text-lime">{away.fairOdds.toFixed(2)}</td>
                      <td className="px-3 py-2.5 text-right text-[0.7rem] text-white/60">{fav.shortName}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      <section id="totali" className="mt-9 scroll-mt-24">
        <SectionTitle kicker="Over / Under" title="Totale punti" hint="Tre linee per partita attorno al totale proiettato. Probabilità calcolate sulle 10.000 simulazioni." />
        <div className="grid gap-3 lg:grid-cols-2">
          {board.byGame.map(({ game }) => {
            const totals = board.offers.filter((o) => o.gameId === game.id && o.market === "total");
            const lines = [...new Set(totals.map((o) => o.line ?? 0))].sort((a, b) => a - b);
            const projection = analysis.projections[game.id];
            if (!lines.length) return null;
            return (
              <Card key={game.id} padded={false}>
                <div className="flex items-center justify-between border-b border-white/6 px-3 py-2">
                  <Link href={`/game/${game.id}`} className="text-[0.74rem] font-medium text-white hover:text-lime">
                    {game.away.abbr} @ {game.home.abbr}
                  </Link>
                  <span className="mono text-[0.6rem] text-fog">proiezione {projection?.total.toFixed(1)}</span>
                </div>
                <div className="divide-y divide-white/5">
                  {lines.map((line) => {
                    const over = totals.find((o) => o.label === `Over ${line}`);
                    const under = totals.find((o) => o.label === `Under ${line}`);
                    if (!over || !under) return null;
                    return (
                      <div key={line} className="grid grid-cols-[auto_1fr_1fr] items-center gap-2 px-3 py-1.5">
                        <span className="mono w-12 text-[0.64rem] text-white/45">{line}</span>
                        <span className="mono text-[0.68rem] text-white/75">
                          Over <span className="text-lime">{pct(over.probability)}</span>{" "}
                          <span className="text-[0.58rem] text-white/35">({over.fairOdds.toFixed(2)})</span>
                        </span>
                        <span className="mono text-right text-[0.68rem] text-white/75">
                          Under <span className="text-lime">{pct(under.probability)}</span>{" "}
                          <span className="text-[0.58rem] text-white/35">({under.fairOdds.toFixed(2)})</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      <section id="handicap" className="mt-9 scroll-mt-24">
        <SectionTitle kicker="Handicap" title="Chi copre la linea" hint="Linee di handicap intorno al margine proiettato: probabilità che casa o ospite copra la linea." />
        <div className="grid gap-3 lg:grid-cols-2">
          {board.byGame.map(({ game }) => {
            const spreads = board.offers.filter((o) => o.gameId === game.id && o.market === "spread");
            const projection = analysis.projections[game.id];
            const homeLines = spreads.filter((o) => o.id.includes("-spread-home-"));
            if (!homeLines.length) return null;
            return (
              <Card key={game.id} padded={false}>
                <div className="flex items-center justify-between border-b border-white/6 px-3 py-2">
                  <Link href={`/game/${game.id}`} className="text-[0.74rem] font-medium text-white hover:text-lime">
                    {game.away.abbr} @ {game.home.abbr}
                  </Link>
                  <span className="mono text-[0.6rem] text-fog">
                    margine {projection && projection.margin > 0 ? "+" : ""}
                    {projection?.margin.toFixed(1)}
                  </span>
                </div>
                <div className="divide-y divide-white/5">
                  {homeLines.map((home) => {
                    const away = spreads.find((o) => o.id === `${game.id}-spread-away-${-home.line!}`);
                    if (!away) return null;
                    return (
                      <div key={home.id} className="px-3 py-1.5">
                        <div className="mono flex items-center justify-between text-[0.66rem] text-white/75">
                          <span>
                            {game.home.shortName} {home.line! > 0 ? "+" : ""}
                            {home.line}
                          </span>
                          <span className="text-lime">
                            {pct(home.probability)} <span className="text-[0.55rem] text-white/35">({home.fairOdds.toFixed(2)})</span>
                          </span>
                        </div>
                        <div className="mono mt-0.5 flex items-center justify-between text-[0.66rem] text-white/50">
                          <span>
                            {game.away.shortName} {away.line! > 0 ? "+" : ""}
                            {away.line}
                          </span>
                          <span>
                            {pct(away.probability)} <span className="text-[0.55rem] text-white/30">({away.fairOdds.toFixed(2)})</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      <section id="scarto" className="mt-9 scroll-mt-24">
        <SectionTitle kicker="Margine esatto" title="Vince con scarto" hint="Fasce di scarto finale. Utile per mercati tipo “vince di 6-10” o “vince di 11+”: sono esiti a bassa probabilità per definizione." />
        <div className="grid gap-3 lg:grid-cols-2">
          {board.byGame.map(({ game }) => {
            const bands = board.offers.filter((o) => o.gameId === game.id && o.market === "margin");
            if (!bands.length) return null;
            const labels = ["1-5", "6-10", "11-15", "16+"];
            return (
              <Card key={game.id} padded={false}>
                <div className="border-b border-white/6 px-3 py-2">
                  <Link href={`/game/${game.id}`} className="text-[0.74rem] font-medium text-white hover:text-lime">
                    {game.away.abbr} @ {game.home.abbr}
                  </Link>
                </div>
                <div className="divide-y divide-white/5">
                  {labels.map((band) => {
                    const home = bands.find((o) => o.id === `${game.id}-margin-home-${band}`);
                    const away = bands.find((o) => o.id === `${game.id}-margin-away-${band}`);
                    if (!home || !away) return null;
                    return (
                      <div key={band} className="grid grid-cols-[3.2rem_1fr_1fr] items-center gap-2 px-3 py-1.5">
                        <span className="mono text-[0.62rem] text-white/45">{band}</span>
                        <span className="mono text-[0.66rem] text-white/75">
                          {game.home.abbr} <span className="text-lime">{pct(home.probability)}</span>{" "}
                          <span className="text-[0.55rem] text-white/30">({home.fairOdds.toFixed(2)})</span>
                        </span>
                        <span className="mono text-right text-[0.66rem] text-white/75">
                          {game.away.abbr} <span className="text-lime">{pct(away.probability)}</span>{" "}
                          <span className="text-[0.55rem] text-white/30">({away.fairOdds.toFixed(2)})</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      <section id="prop" className="mt-9 scroll-mt-24">
        <SectionTitle
          kicker="Giocatori"
          title="Prop del modello"
          hint="Una linea per giocatore con almeno 5 gare e probabilità tra 75% e 84%. La quota minima è il prezzo necessario per un EV del 3%."
          right={
            <Link href="/players" className="text-[0.66rem] text-lime/80 hover:text-lime">
              statistiche giocatori →
            </Link>
          }
        />
        {analysis.playerProps.length ? (
          <Card padded={false} className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left">
                <thead>
                  <tr className="border-b border-white/8 text-[0.55rem] uppercase tracking-wider text-fog">
                    <th className="px-4 py-2.5 font-medium">Giocatore</th>
                    <th className="px-3 py-2.5 font-medium">Partita</th>
                    <th className="px-3 py-2.5 font-medium">Linea</th>
                    <th className="px-3 py-2.5 text-right font-medium">Stima</th>
                    <th className="px-3 py-2.5 text-right font-medium">Prob.</th>
                    <th className="px-3 py-2.5 text-right font-medium">Quota equa</th>
                    <th className="px-3 py-2.5 text-right font-medium">Quota minima</th>
                    <th className="px-3 py-2.5 text-right font-medium">Gare</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {analysis.playerProps.map((p) => (
                    <tr key={`${p.playerId}-${p.metric}`} className="transition hover:bg-white/[0.02]">
                      <td className="px-4 py-2.5">
                        <Link href={`/player/${p.playerId}`} className="text-[0.72rem] font-medium text-white hover:text-lime">
                          {p.playerName}
                        </Link>
                        <div className="mono text-[0.52rem] text-fog">{p.teamAbbr}</div>
                      </td>
                      <td className="mono px-3 py-2.5 text-[0.65rem] text-white/55">{p.gameLabel}</td>
                      <td className="px-3 py-2.5">
                        <Chip tone="lime">{p.lineLabel}</Chip>
                      </td>
                      <td className="mono px-3 py-2.5 text-right text-[0.68rem] text-white/70">{p.expected.toFixed(1)}</td>
                      <td className="mono px-3 py-2.5 text-right text-[0.7rem] font-semibold text-white">{pct(p.probability)}</td>
                      <td className="mono px-3 py-2.5 text-right text-[0.68rem] text-lime">{p.fairOdds.toFixed(2)}</td>
                      <td className="mono px-3 py-2.5 text-right text-[0.68rem] text-white/70">{p.minOdds.toFixed(2)}</td>
                      <td className="mono px-3 py-2.5 text-right text-[0.62rem] text-white/40">{p.sample}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <Empty title="Nessuna prop disponibile" hint="Servono giocatori con almeno 5 gare e una linea nella fascia 75-84%." />
        )}
      </section>

      <div className="mt-8">
        <Callout tone="amber">
          Il tabellone non contiene quote del book: EuroLeague non espone un feed prezzi. Le quote eque sono 1/probabilità
          e indicano il prezzo di equilibrio, non un prezzo offerto. Un esito con probabilità alta resta una stima e può
          perdere: nessuna giocata è certa.
        </Callout>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link href="/market" className="btn">
          Tabellone probabilità →
        </Link>
        <Link href="/builder" className="btn">
          Componi una multipla →
        </Link>
        <Link href="/fonti" className="btn">
          Metodo e fonti →
        </Link>
      </div>
    </main>
  );
}
