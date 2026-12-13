import { filterRows, UnifiedBoardView } from "@/components/unified-board";
import { Callout, Card, SectionTitle, Stat } from "@/nba/components/ui";
import { getUnifiedBoard } from "@/lib/unified-picks";

export const revalidate = 60;

export const metadata = {
  title: "Quote unite · CourtVision AI NBA",
  description:
    "Classifica unica delle giocate migliori di NBA ed EuroLeague: probabilità del modello, prezzo del book o quota equa, confidenza a confronto.",
};

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

export default async function UnifiedOddsPage({ searchParams }: { searchParams: Promise<{ lega?: string }> }) {
  const { lega } = await searchParams;
  const board = await getUnifiedBoard();
  const rows = filterRows(board.rows, lega);
  const best = board.rows[0];
  const strong = board.rows.filter((r) => r.confidence >= 75).length;

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <SectionTitle
        kicker="Strumento"
        title="Quote unite: NBA ed EuroLeague nella stessa classifica"
        hint="Le migliori giocate delle due leghe ordinate per confidenza del modello. Ogni riga porta alla partita nella lega giusta."
      />

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Giocate in classifica" value={String(board.rows.length)} sub="filtrabili per lega" tone="lime" />
        <Stat label="NBA" value={String(board.counts.nba)} sub="prezzi del book" />
        <Stat label="EuroLeague" value={String(board.counts.euroLeague)} sub="quote eque del modello" />
        <Stat
          label="Confidenza alta"
          value={String(strong)}
          sub={best ? `top: ${best.label} · ${pct(best.probability)}` : "nessuna giocata"}
          tone="amber"
        />
      </div>

      {board.notes.length > 0 && (
        <div className="mt-4">
          <Callout tone="amber">{board.notes.join(" ")}</Callout>
        </div>
      )}

      <Card className="mt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-[0.9rem] font-semibold text-white">Classifica unica</div>
          <div className="mono text-[0.6rem] text-white/35">
            aggiornata {new Date(board.generatedAt).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}
          </div>
        </div>

        <UnifiedBoardView rows={rows} basePath="/nba/quote-unite" filter={lega} counts={board.counts} />
      </Card>
    </main>
  );
}
