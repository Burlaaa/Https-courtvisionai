import Link from "next/link";
import { getSlate } from "@/nba/lib/espn";
import { analyzeSlate } from "@/nba/lib/game";
import { AnalystChat } from "@/nba/components/analyst-chat";
import { Card, Chip, Stat } from "@/nba/components/ui";
import { fmtPct, fmtSigned } from "@/nba/lib/format";

export const dynamic = "force-dynamic";

type Search = { searchParams: Promise<{ game?: string }> };

export default async function AnalystPage({ searchParams }: Search) {
  const { game: gameId } = await searchParams;
  const slate = await getSlate();
  const analysis = await analyzeSlate(slate.games, slate.date, slate.label);

  const selected = gameId ? slate.games.find((g) => g.id === gameId) : undefined;
  const gameLabel = selected ? `${selected.away.shortName} @ ${selected.home.shortName}` : undefined;

  const suggestions = selected
    ? [
        `Analizza ${selected.away.abbr} @ ${selected.home.abbr} con proiezione e chiavi tattiche`,
        "Qual è la migliore bet di questa partita e perché?",
        "Chi manca e quanto pesa sul margine?",
        "Confronta lo stile delle due squadre",
        "Mostrami la heat map dei tiri",
      ]
    : [
        "Qual è la miglior bet della giornata?",
        "Cosa consigli di scommettere oggi e perché?",
        "Confronta Brooklyn Nets e Boston Celtics",
        "Come sta giocando Michael Porter Jr.?",
        "Chi ha la miglior difesa della lega?",
        "Heat map dei tiri dei Lakers",
        "Contratto di Julius Randle",
        "I migliori giocatori della lega",
        "Trae Young guida la lega in APG?",
        "Chi ha più assist nella lega?",
        "Classifica per Performance Index",
        "Chi ha la miglior fortuna di lega?",
      ];

  const bestPicks = analysis.picks.slice(0, 3);

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Analista AI</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">Chiedi, e ti rispondo con i numeri</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">
            Ogni risposta segue una pipeline: piano → dati live → calcoli → verifica. Il piano riconosce metrica,
            entità, confronto e verifica della domanda. Se è configurato un provider AI, Claude, ChatGPT, Grok o
            Perplexity riscrivono i fatti verificati; Perplexity può aggiungere la ricerca web con fonti. Se qualcosa
            non torna, resta la risposta calcolata locale.
          </p>
        </div>
        <div className="flex gap-2">
          <Chip tone="lime">dati live ESPN</Chip>
          <Chip tone="neutral">quote europee</Chip>
          <Chip tone="neutral">{slate.label}</Chip>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <AnalystChat gameId={selected?.id} gameLabel={gameLabel} suggestions={suggestions} />

        <div className="space-y-3">
          <Card>
            <div className="label">Stato del feed</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Stat label="Partite" value={slate.games.length} sub={slate.label.toLowerCase()} />
              <Stat label="Pick attive" value={analysis.picks.length} tone="lime" />
              <Stat
                label="Miglior EV"
                value={analysis.picks[0] ? `+${(analysis.picks[0].ev * 100).toFixed(1)}%` : "—"}
                tone="cyan"
              />
              <Stat
                label="Edge medio"
                value={
                  analysis.picks.length
                    ? `${fmtSigned(
                        (analysis.picks.reduce((s, p) => s + p.ev, 0) / analysis.picks.length) * 100,
                        1,
                      )}%`
                    : "—"
                }
              />
            </div>
          </Card>

          <Card>
            <div className="label">Cosa sa fare</div>
            <ul className="mt-2 space-y-2 text-[0.72rem] leading-relaxed text-white/55">
              <li>
                <span className="text-lime">Risposte strutturate</span> — headline, risposta diretta, evidenze, fonti,
                confidenza e follow-up.
              </li>
              <li>
                <span className="text-lime">Squadre e giocatori</span> — PI, metriche, forma, roster, payroll.
              </li>
              <li>
                <span className="text-lime">Confronti</span> — testa a testa tra due squadre, numero per numero.
              </li>
              <li>
                <span className="text-lime">Classifiche e verifiche</span> — leader per APG, RPG, PPG, SPG e BPG;
                risposte Sì/No quando contesti un dato.
              </li>
              <li>
                <span className="text-lime">Confronti tra giocatori</span> — stagione, efficienza, PI e trend recente.
              </li>
              <li>
                <span className="text-lime">Notizie e web</span> — feed ESPN e, se configurata, ricerca Perplexity con
                fonti cliccabili.
              </li>
              <li>
                <span className="text-lime">Stile di gioco</span> — ritmo, ORtg/DRtg, tiro da 3, punti in area,
                transizione, iso.
              </li>
              <li>
                <span className="text-lime">Heat map</span> — coordinate reali dei tiri, zone ed efficienza.
              </li>
              <li>
                <span className="text-lime">Azioni</span> — tipologia di conclusione e punti per tentativo.
              </li>
              <li>
                <span className="text-lime">Infortuni</span> — status e impatto stimato sul margine.
              </li>
              <li>
                <span className="text-lime">Contratti</span> — salari, anni residui, opzioni.
              </li>
              <li>
                <span className="text-lime">Mercato</span> — spread, totali, moneyline, EV e stake.
              </li>
            </ul>
          </Card>

          <Card>
            <div className="label">Modelli &amp; ricerca web</div>
            <p className="mt-2 text-[0.7rem] leading-relaxed text-white/50">
              Sono supportati Claude, ChatGPT, Grok e Perplexity. In modalità automatica Claude scrive la sintesi,
              Perplexity cerca sul web e gli altri provider fanno da fallback. Senza chiavi API risponde il motore
              deterministico locale; nessun provider viene simulato.
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-2">
              <div className="label">Fonti &amp; quote</div>
              <Link href="/nba/fonti" className="text-[0.62rem] text-lime/80 hover:text-lime">
                apri →
              </Link>
            </div>
            <p className="mt-2 text-[0.7rem] leading-relaxed text-white/50">
              Dati live ESPN, con StatMuse API opzionale per la verifica. Basketball Reference, NBA.com/Stats, Spotrac
              e Cleaning the Glass sono link di approfondimento esterni; le quote sono sempre europee (decimali).
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div className="label">Migliori value</div>
              <Link href="/nba/market" className="text-[0.62rem] text-lime/80 hover:text-lime">
                tutti →
              </Link>
            </div>
            <div className="mt-2 space-y-2">
              {bestPicks.length ? (
                bestPicks.map((p) => (
                  <Link
                    key={`${p.gameId}-${p.label}`}
                    href={`/nba/game/${p.gameId}`}
                    className="block rounded-lg border border-white/6 bg-white/[0.02] px-2.5 py-2 transition hover:border-lime/25"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[0.72rem] font-medium text-white">{p.label}</span>
                      <span className="mono shrink-0 text-[0.62rem] text-lime">+{(p.ev * 100).toFixed(1)}%</span>
                    </div>
                    <div className="mono mt-0.5 text-[0.58rem] text-fog">
                      {p.gameLabel} · prob {fmtPct(p.prob, 0)} · stake {p.stake}%
                    </div>
                  </Link>
                ))
              ) : (
                <div className="text-[0.7rem] text-fog">Nessuna linea con valore.</div>
              )}
            </div>
          </Card>

          <div className="rounded-xl border border-white/6 bg-white/[0.015] px-3 py-2.5 text-[0.62rem] leading-relaxed text-white/35">
            L&apos;analista non inventa dati: se un numero non è nel feed, lo dichiara. Nessuna risposta è un consiglio
            finanziario.
          </div>
        </div>
      </div>
    </main>
  );
}
