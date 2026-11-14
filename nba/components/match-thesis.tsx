import type { GameAnalysis } from "@/nba/lib/game";
import { bet365Url } from "@/nba/lib/bet365";
import { fmtOdds, fmtPct, fmtSigned } from "@/nba/lib/format";
import { Bet365Button } from "./bet365-button";
import { Callout, Card, Chip, Stat } from "./ui";

function formLine(wins: number, losses: number, margin: number) {
  return `${wins}-${losses} · ${fmtSigned(margin)} di margine`;
}

function restLine(days: number | null) {
  if (days === null) return "n/d";
  if (days <= 1) return "back-to-back";
  return `${days} giorni`;
}

export function MatchThesis({ analysis }: { analysis: GameAnalysis }) {
  const { game, bestPick, forms, newsSignals, injuries, tactical, simulation, primary } = analysis;
  const best = bestPick;
  const home = game.home;
  const away = game.away;
  const out = injuries.filter((i) => /out|doubtful|questionable|day-to-day/i.test(i.status));
  const news = newsSignals
    .map((signal) => `${signal.teamAbbr} ${signal.adjustment > 0 ? "+" : ""}${signal.adjustment.toFixed(1)}`)
    .join(" · ");

  const factors = [
    {
      label: "Simulazione",
      value: best ? `${fmtPct(best.prob, 1)} vs ${fmtPct(best.implied, 1)} implied` : `${fmtPct(simulation.homeWinProb, 1)} casa · ${fmtPct(simulation.awayWinProb, 1)} ospite`,
      note: best
        ? `${best.simulationIterations?.toLocaleString("it-IT") ?? "10.000"} gare simulate; il modello vede ${fmtPct(best.edge, 1)} di edge.`
        : "La distribuzione non offre un lato con EV sufficiente.",
    },
    {
      label: "Forma L5",
      value: `${home.abbr} ${formLine(forms.home.last5.wins, forms.home.last5.losses, forms.home.last5.margin)} · ${away.abbr} ${formLine(forms.away.last5.wins, forms.away.last5.losses, forms.away.last5.margin)}`,
      note: "Il margine recente è già dentro la proiezione, con peso ridotto.",
    },
    {
      label: "Casa / trasferta",
      value: `${home.abbr} ${fmtSigned(forms.home.home.margin)} · ${away.abbr} ${fmtSigned(forms.away.away.margin)}`,
      note: "Split specifico per il ruolo che avrà in questa partita.",
    },
    {
      label: "Riposo",
      value: `${home.abbr} ${restLine(forms.home.restDays)} · ${away.abbr} ${restLine(forms.away.restDays)}`,
      note: "Back-to-back e riposo entrano come correzioni piccole, non come scuse.",
    },
    {
      label: "Notizie",
      value: news || "nessun segnale associato",
      note: "Headline ESPN, non voci di spogliatoio verificate; impatto massimo ±0,6 punti.",
    },
    {
      label: "Infortuni",
      value: out.length ? `${out.length} giocatori out/doubtful` : "report senza assenze rilevanti",
      note: out.length ? out.slice(0, 3).map((i) => i.name).join(", ") + (out.length > 3 ? "…" : "") : "Il report può cambiare fino al tip-off.",
    },
    {
      label: "Stile",
      value: `${home.abbr} ${fmtPct(tactical.home.paint, 0)} in area · ${away.abbr} ${fmtPct(tactical.away.paint, 0)}`,
      note: `Pressione: ${home.abbr} ${tactical.home.pressure.toFixed(1)} · ${away.abbr} ${tactical.away.pressure.toFixed(1)} (STL+BLK per 100 punti).`,
    },
    {
      label: "Mercato",
      value: primary ? `${primary.provider} · spread ${primary.homeSpread ?? "n/d"} · totale ${primary.total ?? "n/d"}` : "quote non disponibili",
      note: best ? `Quota europea ${fmtOdds(best.american)} sul lato scelto.` : "Senza prezzo non c'è una bet da valutare.",
    },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
      <Card className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-20 -top-20 h-44 w-44 rounded-full bg-lime/10 blur-3xl" />
        <div className="relative">
          <div className="flex items-center justify-between gap-2">
            <div className="label">Cosa puntare</div>
            <Chip tone={best ? (best.rating === "Forte" ? "lime" : "cyan") : "amber"}>{best ? best.rating : "no bet"}</Chip>
          </div>
          {best ? (
            <>
              <div className="mt-3 text-xl font-bold leading-tight text-white">{best.label}</div>
              <div className="mono mt-1 text-[0.68rem] text-fog">
                {best.gameLabel} · quota {fmtOdds(best.american)} · {best.provider}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <Stat label="Prob. simulata" value={fmtPct(best.prob, 1)} tone="lime" />
                <Stat label="EV" value={`+${(best.ev * 100).toFixed(1)}%`} tone="lime" />
                <Stat label="Stake" value={`${best.stake}%`} />
              </div>
              <p className="mt-3 text-[0.72rem] leading-relaxed text-white/55">{best.rationale}</p>
              <Bet365Button href={bet365Url()} label={best.label} gameLabel={best.gameLabel} odds={fmtOdds(best.american)} />
            </>
          ) : (
            <>
              <div className="mt-3 text-lg font-bold leading-tight text-white">Nessun edge abbastanza solido</div>
              <p className="mt-2 text-[0.74rem] leading-relaxed text-white/55">
                Il modello non trova un prezzo abbastanza generoso rispetto alla probabilità simulata. La scelta
                disciplinata è passare, non forzare una giocata solo perché c&apos;è una partita.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Stat label="Casa (sim)" value={fmtPct(simulation.homeWinProb, 1)} tone="lime" />
                <Stat label="Ospite (sim)" value={fmtPct(simulation.awayWinProb, 1)} tone="cyan" />
              </div>
            </>
          )}
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-2">
          <div className="label">In virtù di quali fattori</div>
          <Chip tone="neutral">tracciabili</Chip>
        </div>
        <div className="mt-2 divide-y divide-white/5">
          {factors.map((factor) => (
            <div key={factor.label} className="py-2.5">
              <div className="flex items-start justify-between gap-3">
                <span className="w-24 shrink-0 text-[0.64rem] uppercase tracking-wider text-fog">{factor.label}</span>
                <span className="mono text-right text-[0.68rem] font-semibold text-white/85">{factor.value}</span>
              </div>
              <p className="mt-1 pl-24 text-[0.62rem] leading-relaxed text-white/35">{factor.note}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="lg:col-span-2">
        <Callout tone="amber">
          <strong className="font-semibold">La tesi non è una garanzia.</strong> La probabilità è simulata, l&apos;EV dipende
          dal prezzo e il prezzo può cambiare. Verifica la quota nel book, controlla il report infortuni al tip-off e
          usa uno stake che puoi permetterti di perdere. Gioco vietato ai minori di 18 anni.
        </Callout>
      </div>
    </div>
  );
}
