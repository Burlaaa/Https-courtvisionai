import Link from "next/link";
import type { Metadata } from "next";
import type { Game } from "@/lib/euroleague";
import { getNightDetail, getNightSlate, type NightDetail } from "@/lib/night";
import { fmtDate, fmtTime } from "@/lib/format";
import { MomentumChart } from "@/components/momentum";
import { HighlightsFeed } from "@/components/highlights";
import { Callout, Card, Chip, Empty, SectionTitle, Stat, TeamLogo, cn } from "@/components/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Risultati della notte · CourtVision AI",
  description:
    "I finali dell'ultima notte EuroLeague con parziali, momentum azione per azione, statistiche, protagonisti e play-by-play completo.",
};

type Props = { searchParams: Promise<{ game?: string }> };

const periodLabel = (p: number) => (p <= 4 ? `${p}° quarto` : `Supplementare ${p - 4}`);

export default async function NightPage({ searchParams }: Props) {
  const { game: requested } = await searchParams;
  const slate = await getNightSlate();
  const selected = slate.games.find((g) => g.id === requested) ?? slate.games[slate.games.length - 1] ?? null;
  const detail = selected ? await getNightDetail(selected.id) : null;

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="text-[0.72rem] text-fog hover:text-lime">
          ← Dashboard
        </Link>
        <span className="mono text-[0.6rem] text-white/25">Dati EuroLeague · aggiornato on-demand</span>
      </div>

      <section className="mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="lime">Risultati della notte</Chip>
          <Chip tone="neutral">{slate.label}</Chip>
          <Chip tone="violet">{slate.games.length} finali</Chip>
        </div>
        <h1 className="mt-4 max-w-[20ch] text-3xl font-bold leading-[1.05] tracking-tight text-white sm:text-4xl">
          La notte EuroLeague, <span className="text-lime">spiegata</span>.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/55">
          Parziali, momentum, statistiche e play-by-play: scegli una partita e leggi come è stata decisa.
        </p>
      </section>

      {slate.games.length === 0 ? (
        <div className="mt-8">
          <Empty
            title="Nessuna partita conclusa"
            hint="Nelle ultime cinque notti il feed non ha finali: il calendario è vuoto o la palla a due non è ancora caduta."
          />
          <div className="mt-4 text-center">
            <Link href="/" className="btn">
              Torna alla dashboard
            </Link>
          </div>
        </div>
      ) : (
        <>
          <section className="mt-7">
            <SectionTitle
              kicker="Finali"
              title="Cosa è successo nella notte"
              hint="Clicca un risultato per aprire l'analisi completa: momentum, box score e azioni."
            />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {slate.games.map((g) => {
                const active = selected?.id === g.id;
                return (
                  <Link
                    key={g.id}
                    href={`/notte?game=${g.id}`}
                    className={cn(
                      "card relative overflow-hidden p-4 transition hover:border-white/20",
                      active && "border-lime/40 ring-1 ring-lime/20",
                    )}
                  >
                    <div className="flex items-center justify-between text-[0.6rem] text-fog">
                      <span className="mono">{fmtTime(g.date)}</span>
                      <Chip tone="neutral">Finale</Chip>
                    </div>
                    <div className="mt-3 space-y-2">
                      <ResultRow team={g.away} winner={g.away.winner} />
                      <ResultRow team={g.home} winner={g.home.winner} />
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/6 pt-2 text-[0.6rem]">
                      <span className="truncate text-white/30">{g.venue ?? "EuroLeague"}</span>
                      <span className={active ? "shrink-0 text-lime" : "shrink-0 text-white/40"}>
                        {active ? "In analisi ↓" : "Analisi →"}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {detail ? (
            <GameDetail detail={detail} />
          ) : (
            <div className="mt-8">
              <Callout tone="amber">
                Il riepilogo di questa partita non è disponibile in questo momento. Puoi riprovare tra poco o aprire il{" "}
                <Link href={selected ? `/game/${selected.id}` : "/"} className="text-lime underline">
                  dossier completo
                </Link>
                .
              </Callout>
            </div>
          )}
        </>
      )}

      <div className="mt-10">
        <Callout tone="amber">
          <strong className="font-semibold">Dati e highlight.</strong> Box score, parziali e play-by-play arrivano dalle API
          ufficiali EuroLeague. Le clip video non fanno parte del feed pubblico: le giocate salienti restano nel feed
          testuale, con orologio, quarto e punteggio. Nessuna affiliazione con EuroLeague Basketball.
        </Callout>
      </div>
    </main>
  );
}

function GameDetail({ detail }: { detail: NightDetail }) {
  const { game, momentumMeta: meta } = detail;
  const homeWon = game.home.score > game.away.score;
  const winner = homeWon ? game.home : game.away;
  const margin = Math.abs(game.home.score - game.away.score);
  const run = meta.run;

  const insight = [
    `${winner.shortName} ha chiuso con ${margin} punti di margine.`,
    meta.maxHome > 0 ? `${game.home.abbr} è arrivata a +${meta.maxHome}.` : `${game.home.abbr} non è mai stata avanti.`,
    meta.maxAway < 0 ? `${game.away.abbr} è arrivata a +${Math.abs(meta.maxAway)}.` : `${game.away.abbr} non è mai stata avanti.`,
    meta.leadChanges ? `${meta.leadChanges} cambi di vantaggio.` : "Nessun cambio di vantaggio.",
    meta.peakHome > 0 || meta.peakAway < 0
      ? `Spinta più forte: ${meta.peakHome >= Math.abs(meta.peakAway) ? game.home.abbr : game.away.abbr} +${Math.max(meta.peakHome, Math.abs(meta.peakAway))} nella finestra di 3 minuti.`
      : "",
    run ? `Run più lunga: ${run.teamAbbr} ${run.points}-0.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <Card className="mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 px-5 py-2.5">
          <div className="flex items-center gap-2 text-[0.66rem] text-fog">
            <Chip tone="lime">Finale</Chip>
            <span className="mono">
              {fmtDate(game.date)} · {fmtTime(game.date)}
            </span>
            {detail.venue && <span className="hidden text-white/35 sm:inline">· {detail.venue}</span>}
          </div>
          <Link href={`/game/${game.id}`} className="text-[0.66rem] text-lime/80 hover:text-lime">
            Dossier completo →
          </Link>
        </div>

        <div className="grid items-center gap-4 px-5 py-5 sm:grid-cols-[1fr_auto_1fr]">
          <FinalTeam team={game.away} label="Trasferta" align="left" />
          <div className="text-center">
            <div className="mono text-[0.58rem] uppercase tracking-[0.2em] text-fog">finale</div>
            <div className="mono mt-1 text-4xl font-bold text-white">
              {game.away.score} <span className="text-white/25">–</span> {game.home.score}
            </div>
            <div className="mono mt-1 text-[0.62rem] text-lime">
              {winner.abbr} +{margin}
            </div>
          </div>
          <FinalTeam team={game.home} label="Casa" align="right" />
        </div>

        <QuarterTable detail={detail} />
      </Card>

      <section className="mt-8">
        <SectionTitle
          kicker="Momentum"
          title="Come è girata la partita"
          hint="Media mobile dei punti negli ultimi 3 minuti: sopra la linea la squadra di casa sta segnando più dell'avversaria, sotto il contrario. Misura la spinta, non il vantaggio cumulato."
        />
        <Card>
          {detail.momentum.length > 2 ? (
            <MomentumChart
              points={detail.momentum}
              totalSeconds={meta.totalSeconds}
              homeAbbr={game.home.abbr}
              awayAbbr={game.away.abbr}
            />
          ) : (
            <Empty title="Momentum non disponibile" hint="Servono le azioni con punteggio progressivo." />
          )}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label={`Max ${game.home.abbr}`} value={meta.maxHome > 0 ? `+${meta.maxHome}` : "—"} tone="lime" />
            <Stat
              label={`Max ${game.away.abbr}`}
              value={meta.maxAway < 0 ? `+${Math.abs(meta.maxAway)}` : "—"}
              tone="cyan"
            />
            <Stat label="Cambi di vantaggio" value={meta.leadChanges} />
            <Stat label="Run più lunga" value={run ? `${run.teamAbbr} ${run.points}` : "—"} />
          </div>
          <p className="mt-3 text-[0.72rem] leading-relaxed text-white/50">{insight}</p>
          {meta.runs.length > 0 && (
            <div className="mt-4 border-t border-white/6 pt-3">
              <div className="label">Le run che hanno spostato la partita</div>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {meta.runs.map((r) => (
                  <div
                    key={`${r.teamAbbr}-${r.startT}`}
                    className="rounded-xl border border-white/6 bg-white/[0.02] px-3 py-2"
                  >
                    <div className="mono text-[0.72rem] font-semibold text-lime">
                      {r.teamAbbr} {r.points}-0
                    </div>
                    <div className="mono mt-0.5 text-[0.58rem] text-fog">
                      {periodLabel(r.startPeriod)} {r.startClock} → {periodLabel(r.period)} {r.endClock}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Statistiche"
          title="Il confronto della partita"
          hint="Box score EuroLeague: percentuali, rimbalzi, palle perse, area e contropiede. In evidenza chi ha fatto meglio."
        />
        <Card padded={false} className="overflow-hidden">
          <div className="grid grid-cols-[1fr_1.2fr_1fr] border-b border-white/8 px-4 py-2.5 text-[0.6rem] uppercase tracking-wider">
            <span className="text-lime">{game.home.abbr}</span>
            <span className="text-center text-fog">confronto</span>
            <span className="text-right text-cyan">{game.away.abbr}</span>
          </div>
          <div className="divide-y divide-white/5">
            {detail.statRows.map((row) => (
              <div key={row.label} className="grid grid-cols-[1fr_1.2fr_1fr] items-center gap-2 px-4 py-2">
                <span
                  className={cn(
                    "mono text-[0.74rem]",
                    row.better === "home" ? "font-semibold text-lime" : "text-white/60",
                  )}
                >
                  {row.home}
                </span>
                <span className="text-center text-[0.58rem] uppercase tracking-wider text-fog">{row.label}</span>
                <span
                  className={cn(
                    "mono text-right text-[0.74rem]",
                    row.better === "away" ? "font-semibold text-cyan" : "text-white/60",
                  )}
                >
                  {row.away}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Protagonisti"
          title="I migliori in campo"
          hint="Punti, rimbalzi e assist dal box score. Clicca un nome per il dossier giocatore."
        />
        <div className="grid gap-4 lg:grid-cols-2">
          {[
            { team: game.home, players: detail.topPlayers.home },
            { team: game.away, players: detail.topPlayers.away },
          ].map(({ team, players }) => (
            <Card key={team.id} padded={false} className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-white/8 px-4 py-3">
                <TeamLogo src={team.logo} alt={team.abbr} size={22} />
                <span className="text-sm font-semibold text-white">{team.shortName}</span>
                <span className="mono ml-auto text-[0.58rem] text-fog">{team.records.overall ?? ""}</span>
              </div>
              {players.length ? (
                <ul className="divide-y divide-white/5">
                  {players.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                      <TeamLogo src={p.headshot} alt={p.name} size={28} />
                      <Link
                        href={`/player/${p.id}`}
                        className="min-w-0 flex-1 truncate text-[0.78rem] font-medium text-white transition hover:text-lime"
                      >
                        {p.name}
                      </Link>
                      <span className="mono shrink-0 text-[0.62rem] text-white/45">
                        {p.points} PTS · {p.rebounds} REB · {p.assists} AST
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="p-4">
                  <Empty title="Box score non disponibile" />
                </div>
              )}
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Play-by-play"
          title="Tutte le azioni"
          hint="Ogni giocata della partita, quarto per quarto. Le azioni che segnano punti sono evidenziate."
        />
        <Card padded={false} className="overflow-hidden">
          {detail.periods.length ? (
            detail.periods.map((period, idx) => (
              <details
                key={period.period}
                open={idx === detail.periods.length - 1}
                className="cv-auto group border-b border-white/8 last:border-0"
              >
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 transition hover:bg-white/[0.03]">
                  <span className="text-[0.78rem] font-semibold text-white">{periodLabel(period.period)}</span>
                  <span className="mono ml-auto text-[0.6rem] text-fog">{period.plays.length} azioni</span>
                  <span className="text-white/30 transition group-open:rotate-180">▾</span>
                </summary>
                <div className="divide-y divide-white/5 border-t border-white/6">
                  {period.plays.map((p, i) => (
                    <div
                      key={`${p.id}-${i}`}
                      className={cn(
                        "grid grid-cols-[2.8rem_2rem_1fr_auto] items-start gap-2 px-3 py-2",
                        p.scoring && "bg-lime/[0.03]",
                      )}
                    >
                      <span className="mono text-[0.6rem] text-white/40">{p.clock}</span>
                      <span className="mono text-[0.58rem] text-fog">{p.teamAbbr}</span>
                      <span className="text-[0.7rem] leading-snug text-white/65">{p.text}</span>
                      <span className="mono whitespace-nowrap text-[0.58rem] text-white/35">
                        {p.awayScore}–{p.homeScore}
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            ))
          ) : (
            <div className="p-5">
              <Empty title="Play-by-play non disponibile" hint="EuroLeague non espone le azioni per questa partita." />
            </div>
          )}
        </Card>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Highlights"
          title="Le giocate che hanno deciso la partita"
          hint="Dunk, triple, stoppate e rubate ordinate per importanza, estratte dal play-by-play ufficiale."
        />
        {detail.videos.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {detail.videos.map((v) => (
              <figure key={v.id} className="overflow-hidden rounded-2xl border border-white/8 bg-black/30">
                <video controls playsInline preload="none" poster={v.thumbnail} className="aspect-video w-full bg-black">
                  <source src={v.mp4} type="video/mp4" />
                  Il tuo browser non supporta il video HTML5.
                </video>
                <figcaption className="p-3">
                  <div className="text-[0.78rem] font-medium leading-snug text-white">{v.headline}</div>
                  <div className="mono mt-1 text-[0.58rem] text-fog">
                    {v.duration ? `${Math.floor(v.duration / 60)}:${String(Math.round(v.duration % 60)).padStart(2, "0")}` : ""} · EuroLeague
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <Callout tone="amber">
            Il feed pubblico non include clip video. Le giocate salienti sono nel play-by-play qui sotto.
          </Callout>
        )}
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Giocate chiave"
          title="I momenti che hanno pesato"
          hint="Clutch, and-one, dunk, triple, stoppate e rubate estratti dal play-by-play."
        />
        <Card>
          {detail.highlights.length ? (
            <HighlightsFeed items={detail.highlights} showTeam />
          ) : (
            <Empty title="Nessun highlight disponibile" hint="Servono azioni dal play-by-play della partita." />
          )}
        </Card>
      </section>
    </>
  );
}

function ResultRow({ team, winner }: { team: Game["away"]; winner: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <TeamLogo src={team.logo} alt={team.abbr} size={26} />
      <div className="min-w-0 flex-1">
        <div className={cn("truncate text-[0.82rem]", winner ? "font-semibold text-white" : "text-white/60")}>
          {team.shortName}
        </div>
        <div className="mono text-[0.55rem] text-white/25">{team.records.overall ?? ""}</div>
      </div>
      <div className={cn("mono text-xl font-bold", winner ? "text-white" : "text-white/35")}>{team.score}</div>
    </div>
  );
}

function FinalTeam({ team, label, align }: { team: Game["home"]; label: string; align: "left" | "right" }) {
  return (
    <div className={cn("flex items-center gap-3", align === "right" && "sm:flex-row-reverse sm:text-right")}>
      <Link href={`/team/${team.id}`} className="shrink-0">
        <TeamLogo src={team.logo} alt={team.abbr} size={52} />
      </Link>
      <div className="min-w-0">
        <div className="label">{label}</div>
        <Link href={`/team/${team.id}`} className="text-lg font-bold leading-tight text-white transition hover:text-lime">
          {team.shortName}
        </Link>
        <div className="mono text-[0.62rem] text-fog">{team.records.overall ?? "—"}</div>
      </div>
    </div>
  );
}

function QuarterTable({ detail }: { detail: NightDetail }) {
  const quarters = Math.max(detail.quarters.home.length, detail.quarters.away.length);
  const labels = Array.from({ length: quarters }, (_, i) => (i < 4 ? `Q${i + 1}` : `OT${i - 3}`));
  const rows = [
    { team: detail.game.away, scores: detail.quarters.away },
    { team: detail.game.home, scores: detail.quarters.home },
  ];

  return (
    <div className="overflow-x-auto border-t border-white/8">
      <table className="w-full min-w-[420px] text-center">
        <thead>
          <tr className="text-[0.55rem] uppercase tracking-wider text-fog">
            <th className="px-4 py-2 text-left font-normal">Squadra</th>
            {labels.map((label) => (
              <th key={label} className="px-2 py-2 font-normal">
                {label}
              </th>
            ))}
            <th className="px-4 py-2 text-right font-normal">Tot</th>
          </tr>
        </thead>
        <tbody className="mono text-[0.72rem] text-white/70">
          {rows.map(({ team, scores }) => (
            <tr key={team.id} className="border-t border-white/5">
              <td className="px-4 py-2 text-left text-white">{team.abbr}</td>
              {labels.map((_, i) => (
                <td key={i} className="px-2 py-2">
                  {scores[i] ?? "—"}
                </td>
              ))}
              <td className="px-4 py-2 text-right font-semibold text-white">{team.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
