import Link from "next/link";
import type { ShotAggregate, TeamMetrics } from "@/lib/analytics";
import { fmtPct, fmtSigned } from "@/lib/format";
import type { TeamRankings } from "@/lib/league";
import type { TeamReport } from "@/lib/team-report";
import { RankPill } from "./perf";
import { Card, Chip, SectionTitle, Stat, TeamLogo } from "./ui";

function RankRow({
  label,
  value,
  rank,
  of,
}: {
  label: string;
  value: string;
  rank: number;
  of: number;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/5 py-2 last:border-0">
      <span className="text-[0.7rem] text-white/55">{label}</span>
      <span className="mono text-[0.76rem] font-semibold text-white">{value}</span>
      <RankPill rank={rank} of={of} />
    </div>
  );
}

function FactorList({ title, rows, tone }: { title: string; rows: TeamReport["strengths"]; tone: "lime" | "rose" }) {
  return (
    <div>
      <div className={`label ${tone === "lime" ? "text-lime" : "text-rose"}`}>{title}</div>
      <div className="mt-1.5 space-y-1.5">
        {rows.length ? (
          rows.map((row) => (
            <div key={row.key} className="flex items-center justify-between gap-2 text-[0.68rem]">
              <span className="text-white/55">{row.label}</span>
              <span className="mono text-white/80">{row.value}</span>
              <span className={`mono text-[0.6rem] ${tone === "lime" ? "text-lime/70" : "text-rose/70"}`}>
                #{row.rank}
              </span>
            </div>
          ))
        ) : (
          <p className="text-[0.68rem] text-white/35">Nessun dato sufficiente.</p>
        )}
      </div>
    </div>
  );
}

export function TeamNarrative({ team, report }: { team: TeamMetrics["team"]; report: TeamReport }) {
  return (
    <section className="mt-5">
      <SectionTitle
        kicker="Commento della squadra"
        title="Identità, attacco e cose da guardare"
        hint="Testo generato dai numeri della squadra: nessuna opinione esterna, nessun dato inventato."
      />
      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <Card>
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone="lime">{report.identity}</Chip>
            <Chip tone="neutral">{report.sampleGames > 0 ? `${report.sampleGames} gare nel campione recente` : "campione recente assente"}</Chip>
          </div>
          <h2 className="mt-3 text-xl font-bold leading-tight tracking-tight text-white">{report.headline}</h2>
          <div className="mt-3 space-y-2.5">
            {report.paragraphs.map((paragraph, i) => (
              <p key={i} className="text-[0.76rem] leading-relaxed text-white/60">
                {paragraph}
              </p>
            ))}
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-lime/15 bg-lime/[0.04] px-3 py-2.5">
              <div className="label text-lime/70">Come attacca</div>
              <p className="mt-1 text-[0.68rem] leading-relaxed text-white/55">{report.attack}</p>
            </div>
            <div className="rounded-xl border border-cyan/15 bg-cyan/[0.04] px-3 py-2.5">
              <div className="label text-cyan/70">Come difende</div>
              <p className="mt-1 text-[0.68rem] leading-relaxed text-white/55">{report.defense}</p>
            </div>
          </div>
        </Card>

        <div className="space-y-3">
          {report.bestPlayer && (
            <Card>
              <div className="flex items-center justify-between gap-2">
                <div className="label">Giocatore migliore · PI</div>
                <Chip tone="lime">{report.bestPlayer.pi}/100</Chip>
              </div>
              <Link href={`/player/${report.bestPlayer.id}`} className="mt-3 flex items-center gap-3 rounded-xl transition hover:bg-white/[0.03]">
                <TeamLogo src={report.bestPlayer.headshot} alt={report.bestPlayer.name} size={48} />
                <div className="min-w-0">
                  <div className="truncate text-base font-semibold text-white">{report.bestPlayer.name}</div>
                  <div className="mono mt-0.5 text-[0.66rem] text-lime">{report.bestPlayer.line}</div>
                </div>
              </Link>
              <div className="mono mt-2 text-[0.64rem] text-fog">{report.bestPlayer.efficiency}</div>
              <p className="mt-2 text-[0.65rem] leading-relaxed text-white/40">{report.bestPlayer.note}</p>
            </Card>
          )}
          <Card>
            <div className="label">Fattori chiave</div>
            <div className="mt-2 grid grid-cols-2 gap-4">
              <FactorList title="Punti forti" rows={report.strengths} tone="lime" />
              <FactorList title="Punti deboli" rows={report.weaknesses} tone="rose" />
            </div>
            <div className="mt-3 border-t border-white/6 pt-2.5">
              <div className="label">Da monitorare</div>
              <ul className="mt-1.5 space-y-1.5">
                {report.watch.map((item) => (
                  <li key={item} className="flex gap-2 text-[0.65rem] leading-relaxed text-white/45">
                    <span className="mt-[0.35rem] h-1 w-1 shrink-0 rounded-full bg-lime/60" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        </div>
      </div>
      <p className="mt-2 text-[0.58rem] leading-relaxed text-white/25">
        {team.name} · commento deterministico basato su statistiche stagionali, ultime partite, roster e report infortuni.
      </p>
    </section>
  );
}

export function TeamStatsDossier({
  metrics,
  rankings,
  agg,
  opponent,
}: {
  metrics: TeamMetrics;
  rankings: TeamRankings;
  agg: ShotAggregate;
  opponent?: { fgPct: number; threePct: number; fgRank: number; threeRank: number; of: number; games: number } | null;
}) {
  const pressure = metrics.steals + metrics.blocks;
  return (
    <section className="mt-8">
      <SectionTitle
        kicker="Dispensa statistica"
        title="Produzione, tiro, controllo e metriche avanzate"
        hint="Medie a partita dal feed EuroLeague, percentuali calcolate sui possessi e ranghi di lega. Il campione recente è separato dalla stagione."
      />

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Punti" value={metrics.pf.toFixed(1)} sub={`${metrics.pa.toFixed(1)} subiti`} tone="lime" />
        <Stat label="Tiri" value={`${metrics.fgm.toFixed(1)}/${metrics.fga.toFixed(1)}`} sub={`${fmtPct(metrics.fgPct, 1)} FG`} />
        <Stat label="Da 3" value={`${metrics.tpm.toFixed(1)}/${metrics.tpa.toFixed(1)}`} sub={`${fmtPct(metrics.threePct, 1)} 3P`} />
        <Stat label="Liberi" value={`${metrics.ftm.toFixed(1)}/${metrics.fta.toFixed(1)}`} sub={`${fmtPct(metrics.ftPct, 1)} FT`} />
        <Stat label="Rimbalzi" value={metrics.rebounds.toFixed(1)} sub={`${metrics.orb.toFixed(1)} off · ${metrics.drb.toFixed(1)} def`} />
        <Stat label="Assist" value={metrics.assists.toFixed(1)} sub={`${fmtPct(metrics.astPct, 1)} dei canestri`} />
        <Stat label="Palle perse" value={metrics.turnovers.toFixed(1)} sub={`${fmtPct(metrics.tovPct, 1)} dei possessi`} tone="amber" />
        <Stat label="Falli" value={metrics.fouls.toFixed(1)} sub={`${pressure.toFixed(1)} STL+BLK`} tone="amber" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="label">Tiro e creazione</div>
          <div className="mt-2">
            <RankRow label="True shooting" value={fmtPct(metrics.ts, 1)} rank={rankings.ts.rank} of={rankings.ts.of} />
            <RankRow label="eFG%" value={fmtPct(metrics.efg, 1)} rank={rankings.efg.rank} of={rankings.efg.of} />
            <RankRow label="3P%" value={fmtPct(metrics.threePct, 1)} rank={rankings.threePct.rank} of={rankings.threePct.of} />
            <RankRow label="3PAr (3PA/FGA)" value={fmtPct(metrics.threeRate, 1)} rank={rankings.threeRate.rank} of={rankings.threeRate.of} />
            <RankRow label="FTr (FTA/FGA)" value={fmtPct(metrics.ftRate, 1)} rank={rankings.ftRate.rank} of={rankings.ftRate.of} />
            <RankRow label="Punti/tiro" value={metrics.ptsPerShot.toFixed(2)} rank={rankings.ptsPerShot.rank} of={rankings.ptsPerShot.of} />
            <RankRow label="AST/FGM" value={fmtPct(metrics.astPct, 1)} rank={rankings.astPct.rank} of={rankings.astPct.of} />
            <RankRow label="AST/TO" value={metrics.astTo.toFixed(2)} rank={rankings.astTo.rank} of={rankings.astTo.of} />
          </div>
        </Card>

        <Card>
          <div className="label">Controllo e pressione</div>
          <div className="mt-2">
            <RankRow label="Offensive rating" value={metrics.offRtg.toFixed(1)} rank={rankings.offRtg.rank} of={rankings.offRtg.of} />
            <RankRow label="Defensive rating" value={metrics.defRtg.toFixed(1)} rank={rankings.defRtg.rank} of={rankings.defRtg.of} />
            <RankRow label="Net rating" value={fmtSigned(metrics.netRtg, 1)} rank={rankings.netRtg.rank} of={rankings.netRtg.of} />
            <RankRow label="Palle perse %" value={fmtPct(metrics.tovPct, 1)} rank={rankings.tovPct.rank} of={rankings.tovPct.of} />
            <RankRow label="Palle rubate" value={metrics.steals.toFixed(1)} rank={rankings.steals.rank} of={rankings.steals.of} />
            <RankRow label="Stoppate" value={metrics.blocks.toFixed(1)} rank={rankings.blocks.rank} of={rankings.blocks.of} />
            <RankRow label="Pressione (STL+BLK)" value={pressure.toFixed(1)} rank={rankings.pressure.rank} of={rankings.pressure.of} />
            <RankRow label="Falli" value={metrics.fouls.toFixed(1)} rank={rankings.fouls.rank} of={rankings.fouls.of} />
            {opponent && opponent.games > 0 && (
              <>
                <RankRow
                  label="FG% concesso"
                  value={fmtPct(opponent.fgPct / 100, 1)}
                  rank={opponent.fgRank}
                  of={opponent.of}
                />
                <RankRow
                  label="3P% concesso"
                  value={fmtPct(opponent.threePct / 100, 1)}
                  rank={opponent.threeRank}
                  of={opponent.of}
                />
              </>
            )}
            <RankRow label="Rimbalzi offensivi" value={metrics.orb.toFixed(1)} rank={rankings.orb.rank} of={rankings.orb.of} />
            <RankRow label="Ritmo" value={metrics.pace.toFixed(1)} rank={rankings.pace.rank} of={rankings.pace.of} />
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Card>
          <div className="flex items-center justify-between gap-2">
            <div className="label">Campione recente · come segna</div>
            <Chip tone="neutral">{agg.games} gare</Chip>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Punti area" value={agg.paintPoints} sub="nel campione" />
            <Stat label="Contropiede" value={agg.fastBreakPoints} sub="nel campione" />
            <Stat label="Assist" value={agg.assists} sub="nel campione" />
            <Stat label="Perse" value={agg.turnovers} sub="nel campione" tone="amber" />
          </div>
          <div className="mt-3 space-y-1.5">
            {agg.playTypes.slice(0, 4).map((p) => (
              <div key={p.label} className="flex items-center justify-between gap-2 text-[0.68rem]">
                <span className="text-white/55">{p.label}</span>
                <span className="mono text-white/80">
                  {p.makes}/{p.attempts} · {p.ppp.toFixed(2)} ppp
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[0.58rem] leading-relaxed text-white/25">
            Il campione recente usa le ultime partite concluse con play-by-play, non l&apos;intera stagione.
          </p>
        </Card>

        <Card>
          <div className="label">Lettura rapida</div>
          <div className="mt-2 space-y-2 text-[0.7rem] leading-relaxed text-white/55">
            <p>
              <span className="text-white">Tiro:</span> {fmtPct(metrics.ts, 1)} di true shooting e {fmtPct(metrics.efg, 1)} di eFG%: il
              volume da tre è {fmtPct(metrics.threeRate, 1)} dei tiri.
            </p>
            <p>
              <span className="text-white">Palla:</span> {metrics.assists.toFixed(1)} assist e {metrics.turnovers.toFixed(1)} palle perse;
              il rapporto AST/TO è {metrics.astTo.toFixed(2)}.
            </p>
            <p>
              <span className="text-white">Fisicità:</span> {metrics.rebounds.toFixed(1)} rimbalzi, {metrics.fouls.toFixed(1)} falli e{" "}
              {pressure.toFixed(1)} recuperi più stoppate.
            </p>
            <p>
              <span className="text-white">Ritmo:</span> {metrics.pace.toFixed(1)} possessi per 48 minuti;{" "}
              {metrics.pace >= 101 ? "la squadra vuole correre" : metrics.pace <= 95 ? "la squadra rallenta e costruisce" : "ritmo nella media"}.
            </p>
          </div>
        </Card>
      </div>
    </section>
  );
}
