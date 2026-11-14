import Link from "next/link";
import { notFound } from "next/navigation";
import { getGameAnalysis } from "@/lib/game";
import { buildVerdict } from "@/lib/analyst";
import { fmtDate, fmtPct, fmtTime } from "@/lib/format";
import {
  ActionsPanel,
  ContractsPanel,
  HeatPanel,
  InjuriesPanel,
  ProjectionCard,
  StyleCompare,
  TacticalPanel,
  VerdictPanel,
} from "@/components/game-panels";
import { HighlightsFeed } from "@/components/highlights";
import { PlayerPerformanceList } from "@/components/player-props";
import { SimulationPanel } from "@/components/simulation-panel";
import { MatchThesis } from "@/components/match-thesis";
import { Callout, Card, Chip, SectionTitle, TeamLogo } from "@/components/ui";
import { buildBetBoard } from "@/lib/bets";

export const revalidate = 30;

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params) {
  const { id } = await params;
  const a = await getGameAnalysis(id);
  if (!a) return { title: "Partita non trovata · CourtVision AI" };
  return {
    title: `${a.game.away.shortName} @ ${a.game.home.shortName} · CourtVision AI`,
    description: `Analisi di ${a.game.away.name} @ ${a.game.home.name}: proiezione, quote eque, heat map dei tiri e lettura tattica.`,
  };
}

export default async function GamePage({ params }: Params) {
  const { id } = await params;
  const analysis = await getGameAnalysis(id);
  if (!analysis) notFound();

  const { game, projection, primary } = analysis;
  const verdict = buildVerdict(analysis);

  const anchors = [
    { id: "verdetto", label: "Verdetto" },
    { id: "tesi", label: "Cosa puntare" },
    { id: "simulazione", label: "Simulazione" },
    { id: "stile", label: "Stile" },
    { id: "tiri", label: "Heat map" },
    { id: "azioni", label: "Azioni & schemi" },
    { id: "highlights", label: "Highlights" },
    { id: "infermeria", label: "Disponibilità" },
    { id: "contratti", label: "Contratti" },
    { id: "prop", label: "Prop" },
  ];

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="text-[0.72rem] text-fog hover:text-lime">
          ← Dashboard
        </Link>
        <span className="mono text-[0.62rem] text-white/25">{analysis.sourceNote}</span>
      </div>

      {/* scoreboard header */}
      <Card className="mt-3 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 px-5 py-2.5">
          <div className="flex items-center gap-2 text-[0.68rem] text-fog">
            <Chip tone={game.status.state === "in" ? "rose" : "neutral"}>
              {game.status.state === "in" ? "LIVE" : game.status.completed ? "Finale" : "Palla a due"}
            </Chip>
            <span className="mono">
              {fmtDate(game.date)} · {fmtTime(game.date)}
            </span>
            {game.venue && <span className="hidden text-white/35 sm:inline">· {game.venue}</span>}
          </div>
          <div className="flex items-center gap-2">
            <Chip tone="neutral">quote book non disponibili</Chip>
          </div>
        </div>

        <div className="grid items-center gap-4 px-5 py-5 sm:grid-cols-[1fr_auto_1fr]">
          <TeamBlock team={game.away} label="Trasferta" prob={analysis.simulation.awayWinProb} />
          <div className="text-center">
            <div className="mono text-[0.6rem] uppercase tracking-[0.2em] text-fog">proiezione</div>
            <div className="mono mt-1 text-3xl font-bold text-white">
              {projection.awayPts.toFixed(0)} <span className="text-white/25">–</span> {projection.homePts.toFixed(0)}
            </div>
            <div className="mono mt-1 text-[0.65rem] text-lime">
              {projection.margin > 0 ? game.home.abbr : game.away.abbr} {Math.abs(projection.margin).toFixed(1)} pt
            </div>
          </div>
          <TeamBlock team={game.home} label="Casa" prob={analysis.simulation.homeWinProb} align="right" />
        </div>
      </Card>

      {/* anchor nav */}
      <nav className="sticky top-16 z-40 -mx-5 mt-3 overflow-x-auto border-y border-white/8 bg-[#0a0705]/85 px-5 py-2 backdrop-blur">
        <div className="flex gap-1">
          {anchors.map((a) => (
            <a
              key={a.id}
              href={`#${a.id}`}
              className="whitespace-nowrap rounded-full px-3 py-1 text-[0.68rem] text-white/55 transition hover:bg-white/6 hover:text-white"
            >
              {a.label}
            </a>
          ))}
        </div>
      </nav>

      <section id="verdetto" className="mt-5 grid scroll-mt-28 gap-4 lg:grid-cols-[1.55fr_1fr]">
        <VerdictPanel analysis={analysis} />
        <ProjectionCard analysis={analysis} />
      </section>

      <section id="tesi" className="mt-8 scroll-mt-28">
        <SectionTitle
          kicker="Tesi della partita"
          title="Cosa puntare, perché e in virtù di quali fattori"
          hint="La probabilità nasce dalla simulazione, ma ogni fattore è esplicitato: forma, riposo, notizie, stile e limiti dei dati. Nessun prezzo del book viene inventato."
        />
        <MatchThesis analysis={analysis} />
      </section>

      <section id="simulazione" className="mt-8 scroll-mt-28">
        <SectionTitle
          kicker="Motore autonomo"
          title="10.000 partite, una sola giocata"
          hint="Il modello ricalcola forma, riposo e casa/trasferta, pesa le notizie disponibili e simula il match 10.000 volte. Il risultato è una distribuzione, non una certezza."
        />
        <SimulationPanel analysis={analysis} />
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Modello"
          title="Come nasce la proiezione"
          hint="Rating per 100 possessi, ritmo atteso, vantaggio campo, forma recente e riposo. Ogni numero è ricalcolabile dai dati ufficiali."
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <div className="label">Margine proiettato</div>
            <div className="mono mt-1 text-2xl font-bold text-white">
              {projection.margin > 0 ? "+" : ""}
              {projection.margin.toFixed(1)}
            </div>
            <div className="mt-1 text-[0.62rem] text-fog">a favore di {projection.margin > 0 ? game.home.abbr : game.away.abbr}</div>
          </Card>
          <Card>
            <div className="label">Totale proiettato</div>
            <div className="mono mt-1 text-2xl font-bold text-white">{projection.total.toFixed(1)}</div>
            <div className="mt-1 text-[0.62rem] text-fog">
              linea {primary?.total ?? "n/d"} · {primary?.total ? (projection.total - primary.total > 0 ? "+" : "") + (projection.total - primary.total).toFixed(1) : "—"}
            </div>
          </Card>
          <Card>
            <div className="label">Probabilità casa (sim)</div>
            <div className="mono mt-1 text-2xl font-bold text-lime">{fmtPct(analysis.simulation.homeWinProb, 1)}</div>
            <div className="mt-1 text-[0.62rem] text-fog">
              modello {fmtPct(projection.homeProb, 1)} · EuroLeague {projection.espnHomeProb ? fmtPct(projection.espnHomeProb, 1) : "—"}
            </div>
          </Card>
          <Card>
            <div className="label">Quota equa casa</div>
            <div className="mono mt-1 text-2xl font-bold text-lime">
              {(1 / Math.max(0.001, projection.homeProb)).toFixed(2)}
            </div>
            <div className="mt-1 text-[0.62rem] text-fog">1 / probabilità, senza margine</div>
          </Card>
        </div>
      </section>

      <section id="stile" className="mt-8 scroll-mt-28">
        <SectionTitle
          kicker="Stile di gioco"
          title="Identità, ritmo ed efficienza"
          hint="Rating calcolati sui possessi stimati (FGA + 0,44·FTA − ORB + TOV). Confronto tra le due squadre."
        />
        <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
          <StyleCompare analysis={analysis} />
          <div className="space-y-3">
            <Card>
              <div className="label">Lettura rapida</div>
              <p className="mt-2 text-[0.78rem] leading-relaxed text-white/60">{verdict.bullets[2]}</p>
            </Card>
            <Card>
              <div className="label">Ritmo e possessi</div>
              <div className="mt-2 space-y-2 text-[0.72rem] text-white/60">
                <div className="flex justify-between">
                  <span>{game.home.abbr} in casa</span>
                  <span className="mono text-white">{analysis.home.pace.toFixed(1)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{game.away.abbr} in trasferta</span>
                  <span className="mono text-white">{analysis.away.pace.toFixed(1)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Possessi attesi</span>
                  <span className="mono text-lime">{projection.pace.toFixed(1)}</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      <section id="mercati" className="mt-8 scroll-mt-28">
        <SectionTitle
          kicker="Mercati"
          title="Esito, totali, handicap e scarto"
          hint="Probabilità e quota equa per ogni mercato della partita. Le quote del book non sono disponibili: inserisci il tuo prezzo nella pagina Migliori bet."
          right={
            <Link href="/picks" className="btn text-[0.75rem]">
              Tutte le giocate →
            </Link>
          }
        />
        {(() => {
          const board = buildBetBoard(
            [analysis.game],
            { [analysis.game.id]: analysis.projection },
            { [analysis.game.id]: analysis.simulation },
            analysis.playerProps,
          );
          const totals = board.offers.filter((o) => o.market === "total");
          const totalLines = [...new Set(totals.map((o) => o.line ?? 0))].sort((a, b) => a - b);
          const spreads = board.offers.filter((o) => o.market === "spread" && o.id.includes("-spread-home-"));
          const bands = ["1-5", "6-10", "11-15", "16+"];
          return (
            <div className="grid gap-4 lg:grid-cols-3">
              <Card padded={false}>
                <div className="label border-b border-white/6 px-3 py-2">Totale punti</div>
                <div className="divide-y divide-white/5">
                  {totalLines.map((line) => {
                    const over = totals.find((o) => o.label === `Over ${line}`);
                    const under = totals.find((o) => o.label === `Under ${line}`);
                    if (!over || !under) return null;
                    return (
                      <div key={line} className="px-3 py-2 text-[0.66rem]">
                        <div className="mono flex items-center justify-between text-white/75">
                          <span>Over {line}</span>
                          <span className="text-lime">
                            {(over.probability * 100).toFixed(1)}%{" "}
                            <span className="text-[0.55rem] text-white/30">({over.fairOdds.toFixed(2)})</span>
                          </span>
                        </div>
                        <div className="mono mt-0.5 flex items-center justify-between text-white/50">
                          <span>Under {line}</span>
                          <span>
                            {(under.probability * 100).toFixed(1)}%{" "}
                            <span className="text-[0.55rem] text-white/25">({under.fairOdds.toFixed(2)})</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
              <Card padded={false}>
                <div className="label border-b border-white/6 px-3 py-2">Handicap</div>
                <div className="divide-y divide-white/5">
                  {spreads.map((home) => {
                    const away = board.offers.find((o) => o.id === `${analysis.game.id}-spread-away-${-(home.line ?? 0)}`);
                    if (!away) return null;
                    return (
                      <div key={home.id} className="px-3 py-2 text-[0.66rem]">
                        <div className="mono flex items-center justify-between text-white/75">
                          <span>
                            {analysis.game.home.shortName} {home.line! > 0 ? "+" : ""}
                            {home.line}
                          </span>
                          <span className="text-lime">
                            {(home.probability * 100).toFixed(1)}%{" "}
                            <span className="text-[0.55rem] text-white/30">({home.fairOdds.toFixed(2)})</span>
                          </span>
                        </div>
                        <div className="mono mt-0.5 flex items-center justify-between text-white/50">
                          <span>
                            {analysis.game.away.shortName} {away.line! > 0 ? "+" : ""}
                            {away.line}
                          </span>
                          <span>
                            {(away.probability * 100).toFixed(1)}%{" "}
                            <span className="text-[0.55rem] text-white/25">({away.fairOdds.toFixed(2)})</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
              <Card padded={false}>
                <div className="label border-b border-white/6 px-3 py-2">Scarto vittoria</div>
                <div className="divide-y divide-white/5">
                  {bands.map((band) => {
                    const home = board.offers.find((o) => o.id === `${analysis.game.id}-margin-home-${band}`);
                    const away = board.offers.find((o) => o.id === `${analysis.game.id}-margin-away-${band}`);
                    if (!home || !away) return null;
                    return (
                      <div key={band} className="grid grid-cols-[2.4rem_1fr_1fr] items-center gap-2 px-3 py-2 text-[0.64rem]">
                        <span className="mono text-white/40">{band}</span>
                        <span className="mono text-white/70">
                          {analysis.game.home.abbr} <span className="text-lime">{(home.probability * 100).toFixed(1)}%</span>
                        </span>
                        <span className="mono text-right text-white/70">
                          {analysis.game.away.abbr} <span className="text-lime">{(away.probability * 100).toFixed(1)}%</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          );
        })()}
      </section>

      <section id="tiri" className="mt-8 scroll-mt-28">
        <SectionTitle
          kicker="Heat map"
          title="Dove tira, da dove segna"
          hint="Ogni tiro del play-by-play, con coordinate reali sul campo. Il campione è l'ultima partita conclusa di ciascuna squadra."
        />
        <HeatPanel analysis={analysis} />
      </section>

      <section id="azioni" className="mt-8 scroll-mt-28">
        <SectionTitle
          kicker="Azioni & schemi"
          title="Tipologia di conclusioni e identità tattica"
          hint="Come la squadra arriva al tiro, quanto vale ogni tipo di azione e quali schemi ricorrono."
        />
        <div className="space-y-4">
          <ActionsPanel analysis={analysis} />
          <TacticalPanel analysis={analysis} />
        </div>
      </section>

      <section id="highlights" className="mt-8 scroll-mt-28">
        <SectionTitle
          kicker="Highlights"
          title="Le giocate che hanno deciso la partita"
          hint="Clutch, dunk, triple, stoppate e rubate estratti dal play-by-play. Se la palla a due non è ancora stata alzata, vedi le ultime partite delle due squadre."
        />
        <Card>
          {analysis.highlights.length ? (
            <HighlightsFeed items={analysis.highlights} showTeam />
          ) : (
            <HighlightsFeed
              items={[...(analysis.homeRecent?.highlights ?? []), ...(analysis.awayRecent?.highlights ?? [])].slice(0, 12)}
              showTeam
              emptyTitle="Nessun highlight disponibile"
            />
          )}
        </Card>
      </section>

      <section id="infermeria" className="mt-8 scroll-mt-28">
        <SectionTitle
          kicker="Disponibilità"
          title="Chi manca, secondo le fonti pubbliche"
          hint="EuroLeague non pubblica un injury report strutturato: il sito non inventa assenze. Il report dei club va verificato su BasketNews, Eurohoops e canali ufficiali."
        />
        <InjuriesPanel analysis={analysis} />
      </section>

      <section id="contratti" className="mt-8 scroll-mt-28">
        <SectionTitle
          kicker="Contratti"
          title="Salari e scadenze"
          hint="EuroLeague non rende pubblici i contratti dei giocatori: la sezione resta vuota invece di riportare cifre non verificate."
        />
        <ContractsPanel analysis={analysis} />
      </section>

      <section id="prop" className="mt-8 scroll-mt-28">
        <SectionTitle
          kicker="Prestazioni giocatori"
          title="Le linee più probabili di questa partita"
          hint="Solo prop con probabilità di modello tra 75% e 84% e almeno 5 gare giocate. La proiezione è la media attesa; la quota equa è 1/probabilità, non un prezzo del book."
          right={
            <Link href="/builder" className="btn text-[0.75rem]">
              Componi una multipla →
            </Link>
          }
        />
        <PlayerPerformanceList items={analysis.playerProps} compact />
        <div className="mt-3">
          <Callout tone="cyan">
            <strong className="font-semibold">Quota equa, non quota book.</strong> La quota equa è 1/probabilità; la
            quota minima indica il prezzo necessario per un EV del 3%. Confrontala con quella del tuo book: sotto quella
            soglia, il modello non vede valore.
          </Callout>
        </div>
        <div className="mt-4">
          <Callout tone="amber">
            <strong className="font-semibold">Nessuna quota EuroLeague nel feed.</strong> Non esiste un&apos;API pubblica
            delle quote EuroLeague: le probabilità vengono dal modello, il prezzo lo metti tu dal book. Non piazziamo
            scommesse e non siamo affiliati ad alcun operatore. Gioco vietato ai minori di 18 anni.
          </Callout>
        </div>
      </section>
    </main>
  );
}

function TeamBlock({
  team,
  label,
  prob,
  align = "left",
}: {
  team: { id: string; shortName: string; name: string; abbr: string; logo: string; records: { overall?: string } };
  label: string;
  prob: number;
  align?: "left" | "right";
}) {
  return (
    <div className={`flex items-center gap-3 ${align === "right" ? "sm:flex-row-reverse sm:text-right" : ""}`}>
      <Link href={`/team/${team.id}`} className="flex items-center gap-3 rounded-xl transition hover:opacity-85">
        <TeamLogo src={team.logo} alt={team.abbr} size={54} />
        <div>
          <div className="label">{label}</div>
          <div className="text-lg font-bold leading-tight text-white">{team.shortName}</div>
          <div className="mono text-[0.68rem] text-fog">
            {team.records.overall ?? "—"} · {fmtPct(prob, 0)} di vittoria · dossier →
          </div>
        </div>
      </Link>
    </div>
  );
}
