import Link from "next/link";
import { notFound } from "next/navigation";
import { getGameAnalysis } from "@/nba/lib/game";
import { buildVerdict } from "@/nba/lib/analyst";
import { fmtDate, fmtOdds, fmtPct, fmtTime } from "@/nba/lib/format";
import {
  ActionsPanel,
  ContractsPanel,
  HeatPanel,
  InjuriesPanel,
  MarketPanel,
  PicksPanel,
  ProjectionCard,
  StyleCompare,
  TacticalPanel,
  VerdictPanel,
} from "@/nba/components/game-panels";
import { HighlightsFeed } from "@/nba/components/highlights";
import { PlayerPerformanceList } from "@/nba/components/player-props";
import { SimulationPanel } from "@/nba/components/simulation-panel";
import { MatchThesis } from "@/nba/components/match-thesis";
import { Callout, Card, Chip, SectionTitle, TeamLogo } from "@/nba/components/ui";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params) {
  const { id } = await params;
  const a = await getGameAnalysis(id);
  if (!a) return { title: "Partita non trovata · CourtVision AI" };
  return {
    title: `${a.game.away.shortName} @ ${a.game.home.shortName} · CourtVision AI`,
    description: `Analisi di ${a.game.away.name} @ ${a.game.home.name}: proiezione, quote, heat map, infortuni e contratti.`,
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
    { id: "infermeria", label: "Infortuni" },
    { id: "contratti", label: "Contratti" },
    { id: "mercato", label: "Mercato" },
    { id: "bets", label: "Bet" },
  ];

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/nba" className="text-[0.72rem] text-fog hover:text-lime">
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
            {primary && (
              <>
                <Chip tone="neutral">
                  {primary.homeSpread !== undefined ? `${primary.homeSpread > 0 ? "+" : ""}${primary.homeSpread}` : "n/d"}
                </Chip>
                <Chip tone="neutral">O/U {primary.total ?? "n/d"}</Chip>
                <Chip tone="violet">{primary.provider}</Chip>
              </>
            )}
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
      <nav className="sticky top-16 z-40 -mx-5 mt-3 overflow-x-auto border-y border-white/8 bg-[#050b18]/85 px-5 py-2 backdrop-blur">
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
          hint="La giocata nasce dalla simulazione, ma ogni fattore è esplicitato: prezzo, forma, riposo, notizie, infortuni, stile e mercato. Se non c'è edge, il modello dice di passare."
        />
        <MatchThesis analysis={analysis} />
      </section>

      <section id="simulazione" className="mt-8 scroll-mt-28">
        <SectionTitle
          kicker="Motore autonomo"
          title="10.000 partite, una sola giocata"
          hint="Il modello ricalcola forma, riposo, casa/trasferta, infortuni, notizie e mercato, poi simula il match 10.000 volte. Il risultato è una distribuzione, non una certezza."
        />
        <SimulationPanel analysis={analysis} />
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Modello"
          title="Come nasce la proiezione"
          hint="Rating per 100 possessi, ritmo atteso, vantaggio campo, forma recente, riposo e aggiustamento per gli infortuni. Ogni numero è ricalcolabile."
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
              modello {fmtPct(projection.homeProb, 1)} · ESPN {projection.espnHomeProb ? fmtPct(projection.espnHomeProb, 1) : "—"}
            </div>
          </Card>
          <Card>
            <div className="label">EV migliore</div>
            <div className="mono mt-1 text-2xl font-bold text-white">
              {analysis.bestPick ? `+${(analysis.bestPick.ev * 100).toFixed(1)}%` : "—"}
            </div>
            <div className="mt-1 text-[0.62rem] text-fog">{analysis.bestPick?.label ?? "nessun edge"}</div>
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
          kicker="Infermeria"
          title="Disponibilità e impatto"
          hint="Status dal report ESPN. Il peso sul modello usa anche la quota di punti nell'ultima partita."
        />
        <InjuriesPanel analysis={analysis} />
      </section>

      <section id="contratti" className="mt-8 scroll-mt-28">
        <SectionTitle
          kicker="Contratti"
          title="Salari e scadenze"
          hint="I giocatori più pagati delle due squadre, con anni residui e opzioni."
        />
        <ContractsPanel analysis={analysis} />
      </section>

      <section id="mercato" className="mt-8 scroll-mt-28">
        <SectionTitle
          kicker="Analisi di mercato"
          title="Linea, prezzo e valore"
          hint="Confronto tra book disponibili, linea equa del modello e margine del book (vig)."
        />
        <MarketPanel analysis={analysis} />
        {primary && primary.homeSpread !== undefined && (
          <div className="mt-3 flex flex-wrap gap-2 text-[0.68rem]">
            <Chip tone="neutral">
              Spread implicito casa: {primary.homeNovig ? fmtPct(primary.homeNovig, 1) : "—"}
            </Chip>
            <Chip tone="neutral">Totale implicito over: {primary.totalNovig ? fmtPct(primary.totalNovig, 1) : "—"}</Chip>
            <Chip tone="neutral">ML casa (EU) {fmtOdds(primary.homeML?.american)}</Chip>
            <Chip tone="neutral">ML ospite (EU) {fmtOdds(primary.awayML?.american)}</Chip>
          </div>
        )}
      </section>

      <section id="bets" className="mt-8 scroll-mt-28">
        <SectionTitle
          kicker="Bet consigliate"
          title="Dove il modello vede valore"
          hint="Probabilità dalla simulazione Monte Carlo, EV sul no-vig e stake con Kelly frazionato al 20%, tetto al 3%. Ordinate per valore atteso."
        />
        <PicksPanel analysis={analysis} />
        <div className="mt-6 border-t border-white/8 pt-6">
          <SectionTitle
            kicker="Prestazioni giocatori"
            title="Le linee più probabili di questa partita"
            hint="Solo prop con probabilità di modello tra 75% e 84%, almeno 5 gare e nessun infortunio aperto. La proiezione è la media attesa; il verdetto dice sopra quale quota la bet ha senso. PRA = punti + rimbalzi + assist."
            right={
              <Link href="/nba/builder" className="btn text-[0.75rem]">
                Crea la tua bet →
              </Link>
            }
          />
          <PlayerPerformanceList items={analysis.playerProps} compact />
          <div className="mt-3">
            <Callout tone="cyan">
              <strong className="font-semibold">Quota equa, non quota book.</strong> La quota equa è 1/probabilità; la
              quota minima indica il prezzo necessario per un EV del 3%. Confrontala con quella del tuo book: sotto
              quella soglia, il modello non vede valore.
            </Callout>
          </div>
        </div>
        <div className="mt-4">
          <Callout tone="amber">
            <strong className="font-semibold">Bet365.</strong> Il pulsante apre il book in una nuova scheda. Bet365 non
            espone un&apos;API pubblica: la quota mostrata arriva dal feed e va verificata sul sito. Non piazziamo
            scommesse e non siamo affiliati a Bet365.
          </Callout>
        </div>
        <div className="mt-4">
          <Callout tone="rose">
            <strong className="font-semibold">Attenzione.</strong> Le quote si muovono e questo modello può sbagliare.
            Un EV positivo non è una vincita: è un prezzo favorevole su una scommessa incerta. Non inseguire le perdite e
            non puntare più di quanto puoi permetterti di perdere. Gioco vietato ai minori di 18 anni.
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
      <Link href={`/nba/team/${team.id}`} className="flex items-center gap-3 rounded-xl transition hover:opacity-85">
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
