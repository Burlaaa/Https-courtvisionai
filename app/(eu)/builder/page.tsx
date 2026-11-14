import Link from "next/link";
import { getSlate } from "@/lib/euroleague";
import { analyzeSlate } from "@/lib/game";
import { BetBuilder } from "@/components/bet-builder";
import type { BuilderLeg } from "@/lib/bet-builder";
import { bet365Url } from "@/lib/bet365";
import { Callout, Card, Chip, SectionTitle, Stat } from "@/components/ui";

export const revalidate = 60;

export const metadata = {
  title: "Crea la tua bet · CourtVision AI",
  description:
    "Componi una multipla con le prop del modello EuroLeague: probabilità, quota equa, quota minima ed EV sulla quota che inserisci tu.",
};

export default async function BuilderPage() {
  const slate = await getSlate();
  const analysis = await analyzeSlate(slate.games, slate.date, slate.label);

  const legs: BuilderLeg[] = [
    ...analysis.picks.map(
      (pick): BuilderLeg => ({
        id: `book-${pick.gameId}-${pick.kind}-${pick.label}`,
        gameId: pick.gameId,
        gameLabel: pick.gameLabel,
        label: pick.label,
        kind: "book",
        detail: `${pick.provider} · quota ${pick.decimal.toFixed(2)} · EV +${(pick.ev * 100).toFixed(1)}%`,
        probability: pick.prob,
        fairOdds: 1 / Math.max(pick.prob, 0.001),
        minOdds: 1.03 / Math.max(pick.prob, 0.001),
        bookOdds: pick.decimal,
        rationale: pick.rationale,
      }),
    ),
    ...analysis.playerProps.map(
      (prop): BuilderLeg => ({
        id: `prop-${prop.playerId}-${prop.metric}`,
        gameId: prop.gameId,
        gameLabel: prop.gameLabel,
        label: `${prop.playerName} ${prop.lineLabel}`,
        kind: "prop",
        detail: `Stima modello · ${prop.metricLabel} · ${prop.gameLabel}`,
        probability: prop.probability,
        fairOdds: prop.fairOdds,
        minOdds: prop.minOdds,
        rationale: prop.rationale,
      }),
    ),
  ].sort((a, b) => b.probability - a.probability);

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Bet builder · {slate.label}</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">Crea la tua bet</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">
            Metti insieme le prop del modello. Il motore calcola la probabilità di fattibilità, la quota equa e la quota
            minima per un EV del 3%; se inserisci la quota reale del book, calcola anche EV ed edge. Una sola giocata per
            partita: la combinazione tratta le selezioni come indipendenti.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Giocate" value={legs.length} />
          <Stat label="Quote eque" value={legs.length} tone="lime" />
          <Stat label="Prop modello" value={analysis.playerProps.length} tone="cyan" />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Chip tone="lime">10.000 simulazioni</Chip>
        <Chip tone="cyan">quote eque</Chip>
        <Chip tone="neutral">max 4 giocate</Chip>
        <Chip tone="neutral">una per partita</Chip>
        <Link href="/market" className="ml-auto text-[0.68rem] text-white/45 hover:text-lime">
          ← Torna alle probabilità
        </Link>
      </div>

      <section className="mt-6">
        <BetBuilder legs={legs} bet365Href={bet365Url()} />
      </section>

      <div className="mt-5">
        <Callout tone="amber">
          <strong className="font-semibold">Nessuna garanzia.</strong> La percentuale di fattibilità è una stima del
          modello, non una previsione certa. EuroLeague non espone le quote del book: inserisci il prezzo reale per valutare
          l&apos;EV. Gioco vietato ai minori di 18 anni.
        </Callout>
      </div>

      <section className="mt-8">
        <SectionTitle
          kicker="Metodo"
          title="Perché una sola giocata per partita"
          hint="Più prop dello stesso match condividono ritmo, forma e risultato: moltiplicare le probabilità come se fossero indipendenti sovrastimerebbe la combinazione."
        />
        <Card>
          <p className="text-[0.72rem] leading-relaxed text-white/55">
            Il builder usa il prodotto delle probabilità del modello solo tra partite diverse. Confronta la quota del
            parlay con la quota minima: sotto quella soglia il prezzo non copre il rischio. EuroLeague non espone le
            quote del book, quindi l&apos;EV resta vuoto finché non inserisci un prezzo reale. Le prop hanno probabilità
            tra 75% e 84%.
          </p>
        </Card>
      </section>
    </main>
  );
}
