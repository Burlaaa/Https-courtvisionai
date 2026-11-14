import type { GameAnalysis } from "@/lib/game";
import { fmtPct, fmtSigned } from "@/lib/format";
import { Callout, Card, Chip, Stat } from "./ui";

function formLine(wins: number, losses: number, margin: number) {
  return `${wins}-${losses} · ${fmtSigned(margin)} di margine`;
}

function restLine(days: number | null) {
  if (days === null) return "n/d";
  if (days <= 1) return "back-to-back";
  return `${days} giorni`;
}

const fair = (probability: number) => (1 / Math.max(0.001, Math.min(0.999, probability))).toFixed(2);

export function MatchThesis({ analysis }: { analysis: GameAnalysis }) {
  const { game, forms, newsSignals, injuries, tactical, simulation } = analysis;
  const home = game.home;
  const away = game.away;
  const out = injuries.filter((i) => /out|doubtful|questionable|day-to-day/i.test(i.status));
  const news = newsSignals
    .map((signal) => `${signal.teamAbbr} ${signal.adjustment > 0 ? "+" : ""}${signal.adjustment.toFixed(1)}`)
    .join(" · ");
  const favorite = simulation.homeWinProb >= simulation.awayWinProb ? home : away;
  const favoriteProb = Math.max(simulation.homeWinProb, simulation.awayWinProb);

  const factors = [
    {
      label: "Simulazione",
      value: `${fmtPct(simulation.homeWinProb, 1)} ${home.abbr} · ${fmtPct(simulation.awayWinProb, 1)} ${away.abbr}`,
      note: `${simulation.iterations.toLocaleString("it-IT")} partite simulate con seed deterministico: la distribuzione, non un pronostico secco.`,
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
      note: "Headline Eurohoops, non voci di spogliatoio verificate; impatto massimo ±0,6 punti.",
    },
    {
      label: "Infortuni",
      value: out.length ? `${out.length} giocatori out/doubtful` : "report non pubblicato dalla lega",
      note: out.length
        ? out.slice(0, 3).map((i) => i.name).join(", ") + (out.length > 3 ? "…" : "")
        : "EuroLeague non diffonde un injury report strutturato: controlla BasketNews, Eurohoops e i canali dei club.",
    },
    {
      label: "Stile",
      value: `${home.abbr} ${fmtPct(tactical.home.paint, 0)} in area · ${away.abbr} ${fmtPct(tactical.away.paint, 0)}`,
      note: `Pressione: ${home.abbr} ${tactical.home.pressure.toFixed(1)} · ${away.abbr} ${tactical.away.pressure.toFixed(1)} (STL+BLK per 100 punti).`,
    },
    {
      label: "Mercato",
      value: "quote book non disponibili",
      note: "Nessun feed pubblico espone le quote EuroLeague: il sito pubblica probabilità e quote eque del modello, non prezzi del book.",
    },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
      <Card className="relative overflow-hidden">
        <div className="relative">
          <div className="flex items-center justify-between gap-2">
            <div className="label">Pronostico del modello</div>
            <Chip tone="lime">EuroLeague</Chip>
          </div>
          <div className="mt-3 text-xl font-bold leading-tight text-white">
            {favorite.shortName} favorita ({fmtPct(favoriteProb, 1)})
          </div>
          <div className="mono mt-1 text-[0.68rem] text-fog">
            {away.abbr} {analysis.projection.awayPts.toFixed(1)} – {analysis.projection.homePts.toFixed(1)} {home.abbr} · totale{" "}
            {analysis.projection.total.toFixed(1)}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat label={`${home.abbr} vince`} value={fmtPct(simulation.homeWinProb, 1)} tone="lime" />
            <Stat label={`${away.abbr} vince`} value={fmtPct(simulation.awayWinProb, 1)} tone="cyan" />
            <Stat label="Quota equa" value={fair(favoriteProb)} sub="non è un prezzo del book" />
          </div>
          <p className="mt-3 text-[0.72rem] leading-relaxed text-white/55">
            La quota equa è semplicemente <span className="mono text-white/80">1 / probabilità</span>: dice quanto dovrebbe
            pagare un book senza margine. Se il prezzo reale è più alto, la giocata ha valore; sotto, no.
          </p>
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
          <strong className="font-semibold">La tesi non è una garanzia.</strong> La probabilità è simulata e la quota equa
          non è un prezzo reale. Verifica la quota nel tuo book, controlla le condizioni dei roster al tip-off e usa uno
          stake che puoi permetterti di perdere. Gioco vietato ai minori di 18 anni.
        </Callout>
      </div>
    </div>
  );
}
