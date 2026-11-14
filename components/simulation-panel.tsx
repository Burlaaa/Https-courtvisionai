import type { GameAnalysis } from "@/lib/game";
import { fmtPct, fmtSigned } from "@/lib/format";
import { Card, Chip, Stat } from "./ui";

function formLabel(wins: number, losses: number) {
  return `${wins}-${losses}`;
}

export function SimulationPanel({ analysis }: { analysis: GameAnalysis }) {
  const sim = analysis.simulation;
  const modelSpread = -Math.round(sim.meanMargin * 2) / 2;
  const modelTotal = Math.round(sim.meanTotal * 2) / 2;

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="label">Motore autonomo · Monte Carlo</div>
            <h3 className="mt-1 text-xl font-bold tracking-tight text-white">
              {sim.iterations.toLocaleString("it-IT")} partite simulate
            </h3>
          </div>
          <Chip tone="violet">seed deterministico</Chip>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Casa" value={fmtPct(sim.homeWinProb, 1)} tone="lime" />
          <Stat label="Margine medio" value={fmtSigned(sim.meanMargin)} />
          <Stat label="Totale medio" value={sim.meanTotal.toFixed(1)} />
          <Stat label="Intervallo 90%" value={`${fmtSigned(sim.p5Margin)} / ${fmtSigned(sim.p95Margin)}`} tone="cyan" />
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl border border-white/6 bg-white/[0.02] px-3 py-2.5">
            <div className="label">
              Copertura spread modello {modelSpread > 0 ? "+" : ""}
              {modelSpread}
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="mono text-sm font-semibold text-white">{analysis.game.home.abbr}</span>
              <span className="mono text-sm font-semibold text-lime">{fmtPct(sim.homeCover(modelSpread), 1)}</span>
              <span className="mono text-sm font-semibold text-cyan">{fmtPct(sim.awayCover(modelSpread), 1)}</span>
              <span className="mono text-sm font-semibold text-white">{analysis.game.away.abbr}</span>
            </div>
          </div>
          <div className="rounded-xl border border-white/6 bg-white/[0.02] px-3 py-2.5">
            <div className="label">Totale modello {modelTotal}</div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="mono text-sm font-semibold text-cyan">Under {fmtPct(sim.under(modelTotal), 1)}</span>
              <span className="mono text-sm font-semibold text-lime">Over {fmtPct(sim.over(modelTotal), 1)}</span>
            </div>
          </div>
        </div>

        <p className="mt-3 text-[0.62rem] leading-relaxed text-white/35">
          Ogni simulazione estrae un ritmo comune e l’esecuzione delle due squadre. La proiezione incorpora forma
          recente, riposo, split casa/trasferta, infortuni e notizie EuroLeague; il mercato resta un ancoraggio separato.
        </p>
      </Card>

      <Card className="relative overflow-hidden">
        <div className="relative">
          <div className="flex items-center justify-between gap-2">
            <div className="label">Quote eque del modello</div>
            <Chip tone="cyan">1 / probabilità</Chip>
          </div>
          <div className="mt-3 space-y-2">
            {[
              {
                label: `${analysis.game.home.abbr} vince`,
                probability: sim.homeWinProb,
              },
              {
                label: `${analysis.game.away.abbr} vince`,
                probability: sim.awayWinProb,
              },
              {
                label: `${analysis.game.home.abbr} ${modelSpread > 0 ? "+" : ""}${modelSpread}`,
                probability: sim.homeCover(modelSpread),
              },
              {
                label: `Over ${modelTotal}`,
                probability: sim.over(modelTotal),
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/6 bg-white/[0.02] px-3 py-2"
              >
                <span className="truncate text-[0.74rem] font-medium text-white/85">{row.label}</span>
                <span className="mono text-[0.7rem] text-fog">{fmtPct(row.probability, 1)}</span>
                <span className="mono w-14 text-right text-[0.8rem] font-semibold text-lime">
                  {(1 / Math.max(0.001, row.probability)).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[0.62rem] leading-relaxed text-white/35">
            La colonna arancio è la quota equa (1 / probabilità). Non è una quota del book: confrontala con il prezzo
            reale, che include il margine dell&apos;operatore.
          </p>
        </div>
      </Card>

      <Card className="lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="label">Segnali usati dal motore</div>
            <p className="mt-1 text-[0.68rem] leading-relaxed text-white/45">
              Ogni fattore è automatico e pesato in punti. Le notizie testuali hanno un tetto di ±0,6 punti: non
              possono ribaltare una proiezione da sole.
            </p>
          </div>
          <Chip tone="cyan">auditabile</Chip>
        </div>

        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {[
            { side: "Casa", team: analysis.game.home, form: analysis.forms.home },
            { side: "Trasferta", team: analysis.game.away, form: analysis.forms.away },
          ].map(({ side, team, form }) => (
            <div key={team.id} className="rounded-xl border border-white/6 bg-white/[0.02] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[0.78rem] font-semibold text-white">
                  {team.abbr} <span className="font-normal text-white/35">· {side}</span>
                </div>
                <div className="mono text-[0.62rem] text-fog">
                  ultime 5: {formLabel(form.last5.wins, form.last5.losses)}
                </div>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-[0.62rem] text-fog">
                <div>
                  <div className="label">Margine L5</div>
                  <div className="mono mt-0.5 text-white/75">{fmtSigned(form.last5.margin)}</div>
                </div>
                <div>
                  <div className="label">Casa / fuori</div>
                  <div className="mono mt-0.5 text-white/75">
                    {fmtSigned(form.home.margin)} / {fmtSigned(form.away.margin)}
                  </div>
                </div>
                <div>
                  <div className="label">Riposo</div>
                  <div className="mono mt-0.5 text-white/75">
                    {form.restDays === null ? "n/d" : `${form.restDays}g`}
                  </div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {form.results.slice(0, 10).map((r, i) => (
                  <span
                    key={`${team.id}-${i}`}
                    className={
                      r === "V"
                        ? "rounded bg-lime/10 px-1.5 py-0.5 text-[0.58rem] font-semibold text-lime"
                        : "rounded bg-rose/10 px-1.5 py-0.5 text-[0.58rem] font-semibold text-rose"
                    }
                  >
                    {r}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div>
            <div className="label">Aggiustamenti in punti</div>
            {analysis.projection.adjustments.length ? (
              <ul className="mt-1.5 space-y-1.5">
                {analysis.projection.adjustments.map((row) => (
                  <li key={row.key} className="flex items-start justify-between gap-3 text-[0.68rem] text-white/55">
                    <span>{row.label}</span>
                    <span className="mono shrink-0 text-white/75">
                      {fmtSigned(row.home)} / {fmtSigned(row.away)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-[0.68rem] text-white/35">Nessun aggiustamento oltre a infortuni e mercato.</p>
            )}
          </div>
          <div>
            <div className="label">Notizie con segnale</div>
            {analysis.newsSignals.length ? (
              <ul className="mt-1.5 space-y-1.5">
                {analysis.newsSignals.flatMap((signal) =>
                  signal.headlines.slice(0, 2).map((headline) => (
                    <li key={`${signal.teamId}-${headline.headline}`} className="text-[0.66rem] leading-relaxed text-white/55">
                      <span className="mono mr-1 text-white/35">{signal.teamAbbr}</span>
                      {headline.headline}
                    </li>
                  )),
                )}
              </ul>
            ) : (
              <p className="mt-1.5 text-[0.68rem] text-white/35">Nessuna notizia EuroLeague associata alle due squadre.</p>
            )}
            <p className="mt-2 text-[0.58rem] leading-relaxed text-white/30">
              Le voci di spogliatoio sono trattate come contesto, non come dati verificati. La fonte è EuroLeague News.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
