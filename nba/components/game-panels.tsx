import Link from "next/link";
import type { GameAnalysis } from "@/nba/lib/game";
import { buildVerdict } from "@/nba/lib/analyst";
import { fmtOdds, fmtPct, fmtSalary, fmtSigned } from "@/nba/lib/format";
import { bet365Url } from "@/nba/lib/bet365";
import { Bet365Button } from "./bet365-button";
import { ShotCourt, HeatLegend, ZoneTable } from "./court";
import { Callout, Card, Chip, DualRow, Empty, Meter, ProbabilityBar, Stat, TeamLogo, cn } from "./ui";

/* ------------------------------------------------------------- verdict ---- */

export function VerdictPanel({ analysis }: { analysis: GameAnalysis }) {
  const v = buildVerdict(analysis);
  const toneBorder =
    v.tone === "lime" ? "border-lime/25" : v.tone === "cyan" ? "border-cyan/25" : "border-amber/25";
  return (
    <Card className={cn("relative overflow-hidden", toneBorder)}>
      <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-lime/10 blur-3xl" />
      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <div className="label">Verdetto dell&apos;analista</div>
          <Chip tone={v.tone}>{analysis.bestPick ? analysis.bestPick.rating : "no edge"}</Chip>
        </div>
        <h2 className="mt-3 text-2xl font-bold leading-tight tracking-tight text-white">{v.headline}</h2>
        <p className="mt-2 text-[0.78rem] leading-relaxed text-white/55">{v.sub}</p>
        <ul className="mt-4 space-y-2">
          {v.bullets.map((b, i) => (
            <li key={i} className="flex gap-2.5 text-[0.75rem] leading-relaxed text-white/70">
              <span className="mt-[0.42rem] h-1.5 w-1.5 shrink-0 rounded-full bg-lime/70" />
              <span>{b}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

export function ProjectionCard({ analysis }: { analysis: GameAnalysis }) {
  const { projection: p, game } = analysis;
  return (
    <Card>
      <div className="label">Proiezione del modello</div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="text-center">
          <TeamLogo src={game.home.logo} alt={game.home.abbr} size={38} />
          <div className="mt-2 text-2xl font-bold text-white">{p.homePts.toFixed(0)}</div>
          <div className="text-[0.6rem] uppercase tracking-wider text-fog">{game.home.abbr}</div>
        </div>
        <div className="text-center">
          <div className="mono text-[0.65rem] text-fog">margine</div>
          <div className="mono text-lg font-bold text-lime">{fmtSigned(p.margin)}</div>
          <div className="mono text-[0.6rem] text-white/30">tot {p.total.toFixed(0)}</div>
        </div>
        <div className="text-center">
          <TeamLogo src={game.away.logo} alt={game.away.abbr} size={38} />
          <div className="mt-2 text-2xl font-bold text-white">{p.awayPts.toFixed(0)}</div>
          <div className="text-[0.6rem] uppercase tracking-wider text-fog">{game.away.abbr}</div>
        </div>
      </div>

      <div className="mt-4">
        <ProbabilityBar
          left={p.homeProb}
          right={1 - p.homeProb}
          leftLabel={`${game.home.shortName} (casa)`}
          rightLabel={`${game.away.shortName} (trasferta)`}
        />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <Stat label="Possessi" value={p.pace.toFixed(1)} />
        <Stat label="Modello" value={fmtPct(p.modelHomeProb, 0)} sub="prob. casa" />
        <Stat label="ESPN" value={p.espnHomeProb ? fmtPct(p.espnHomeProb, 0) : "—"} sub="predictor" />
      </div>

      {p.calibrated && (        <p className="mt-2 text-[0.6rem] leading-relaxed text-white/30">
          Proiezione grezza {p.rawHomePts.toFixed(1)}–{p.rawAwayPts.toFixed(1)} (margine {fmtSigned(p.rawMargin)}).
          Il modello conserva il {Math.round(p.anchorWeight * 100)}% del proprio scostamento dalla linea: il resto è mercato.
        </p>
      )}

      <div className="mt-3 space-y-2 text-[0.66rem] leading-relaxed text-fog">
        <div className="flex items-start justify-between gap-2">
          <span>Aggiustamento infortuni</span>
          <span className="mono text-white/70">
            {fmtSigned(-(p.injuryHome.adj * 0.5))} / {fmtSigned(-(p.injuryAway.adj * 0.5))}
          </span>
        </div>
        <div className="flex items-start justify-between gap-2">
          <span>Vantaggio campo</span>
          <span className="mono text-white/70">+2,7</span>
        </div>
        {p.adjustments.map((row) => (
          <div key={row.key} className="flex items-start justify-between gap-2">
            <span>{row.label}</span>
            <span className="mono text-white/70">
              {fmtSigned(row.home)} / {fmtSigned(row.away)}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-3 border-t border-white/5 pt-2.5 text-[0.6rem] leading-relaxed text-white/30">
        {analysis.sourceNote}
      </p>
    </Card>
  );
}

/* --------------------------------------------------------------- style ---- */

export function StyleCompare({ analysis }: { analysis: GameAnalysis }) {
  const { home, away, tactical } = analysis;
  const rows: { label: string; h: number; a: number; fmt: (n: number) => string; invert?: boolean; hint: string }[] = [
    {
      label: "Ritmo (possessi)",
      h: home.pace,
      a: away.pace,
      fmt: (n) => n.toFixed(1),
      hint: `${home.pace > away.pace ? home.team.abbr : away.team.abbr} vuole correre di più`,
    },
    { label: "Offensive rating", h: home.offRtg, a: away.offRtg, fmt: (n) => n.toFixed(1), hint: "punti per 100 possessi" },
    {
      label: "Defensive rating",
      h: home.defRtg,
      a: away.defRtg,
      fmt: (n) => n.toFixed(1),
      invert: true,
      hint: "più basso è meglio",
    },
    { label: "eFG%", h: home.efg * 100, a: away.efg * 100, fmt: (n) => `${n.toFixed(1)}%`, hint: "efficienza reale al tiro" },
    {
      label: "Volume da 3",
      h: home.threeRate * 100,
      a: away.threeRate * 100,
      fmt: (n) => `${n.toFixed(1)}%`,
      hint: "percentuale di tiri presi dall'arco",
    },
    { label: "AST/TO", h: home.astTo, a: away.astTo, fmt: (n) => n.toFixed(2), hint: "circolazione palla" },
    {
      label: "Punti in area",
      h: tactical.home.paint * 100,
      a: tactical.away.paint * 100,
      fmt: (n) => `${n.toFixed(0)}%`,
      hint: "quota di punti nel pitturato",
    },
    {
      label: "Transizione",
      h: tactical.home.transition * 100,
      a: tactical.away.transition * 100,
      fmt: (n) => `${n.toFixed(0)}%`,
      hint: "punti in contropiede",
    },
    { label: "FT rate", h: home.ftRate * 100, a: away.ftRate * 100, fmt: (n) => `${n.toFixed(1)}%`, hint: "libero per tiro" },
    { label: "True shooting", h: home.ts * 100, a: away.ts * 100, fmt: (n) => `${n.toFixed(1)}%`, hint: "efficienza complessiva al tiro" },
    { label: "AST/FGM", h: home.astPct * 100, a: away.astPct * 100, fmt: (n) => `${n.toFixed(1)}%`, hint: "canestri assistiti" },
    {
      label: "Palle perse",
      h: home.tovPct * 100,
      a: away.tovPct * 100,
      fmt: (n) => `${n.toFixed(1)}%`,
      invert: true,
      hint: "percentuale sui possessi: meno è meglio",
    },
    { label: "Rimbalzi off.", h: home.orb, a: away.orb, fmt: (n) => n.toFixed(1), hint: "secondi tiri concessi" },
    { label: "Palle rubate", h: home.steals, a: away.steals, fmt: (n) => n.toFixed(1), hint: "pressione sulle linee di passaggio" },
    { label: "Stoppate", h: home.blocks, a: away.blocks, fmt: (n) => n.toFixed(1), hint: "protezione del ferro" },
    {
      label: "Falli",
      h: home.fouls,
      a: away.fouls,
      fmt: (n) => n.toFixed(1),
      invert: true,
      hint: "meno falli = più libertà difensiva",
    },
    { label: "Punti/tiro", h: home.ptsPerShot, a: away.ptsPerShot, fmt: (n) => n.toFixed(2), hint: "punti per tiro tentato" },
    { label: "Liberi %", h: home.ftPct * 100, a: away.ftPct * 100, fmt: (n) => `${n.toFixed(1)}%`, hint: "precisione dalla lunetta" },
  ];

  return (
    <Card>
      <div className="mb-2 flex items-center justify-between text-[0.62rem] uppercase tracking-wider">
        <span className="flex items-center gap-2 text-lime">
          <TeamLogo src={home.team.logo} alt={home.team.abbr} size={18} /> {home.team.abbr}
        </span>
        <span className="text-fog">confronto</span>
        <span className="flex items-center gap-2 text-cyan">
          {away.team.abbr} <TeamLogo src={away.team.logo} alt={away.team.abbr} size={18} />
        </span>
      </div>
      <div className="divide-y divide-white/5">
        {rows.map((r) => {
          const total = r.h + r.a || 1;
          const share = r.invert ? r.a / total : r.h / total;
          return (
            <DualRow
              key={r.label}
              label={r.label}
              left={r.fmt(r.h)}
              right={r.fmt(r.a)}
              leftShare={share}
              hint={r.hint}
            />
          );
        })}
      </div>
    </Card>
  );
}

/* --------------------------------------------------------------- shots ---- */

export function HeatPanel({ analysis }: { analysis: GameAnalysis }) {
  const sides = [
    { team: analysis.game.home, recent: analysis.homeRecent, accent: "lime" as const },
    { team: analysis.game.away, recent: analysis.awayRecent, accent: "cyan" as const },
  ];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {sides.map(({ team, recent, accent }) => {
        const made = recent?.pbp.shots.filter((s) => s.made).length ?? 0;
        return (
          <Card key={team.id}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TeamLogo src={team.logo} alt={team.abbr} size={22} />
                <span className="text-sm font-semibold text-white">{team.shortName}</span>
              </div>
              {recent && (
                <Chip tone={recent.won ? "mint" : "rose"}>
                  {recent.won ? "V" : "P"} {recent.teamScore}-{recent.oppScore} vs {recent.opponent?.abbr}
                </Chip>
              )}
            </div>
            {recent && recent.pbp.shots.length ? (
              <>
                <div className="mt-3">
                  <ShotCourt heat={recent.heat} shots={recent.pbp.shots} />
                </div>
                <HeatLegend shots={recent.pbp.shots.length} made={made} />
                <ZoneTable zones={recent.pbp.zones} accent={accent} />
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <Stat label="Punti area" value={recent.box.pointsInPaint ?? recent.pbp.paintPoints} />
                  <Stat label="Contropiede" value={recent.box.fastBreakPoints ?? recent.pbp.fastBreakPoints} />
                  <Stat label="3PT" value={`${recent.pbp.tpm}/${recent.pbp.tpa}`} />
                </div>
              </>
            ) : (
              <div className="mt-3">
                <Empty title="Nessun play-by-play disponibile" hint="Il campione viene dall'ultima partita conclusa." />
              </div>
            )}
            <p className="mt-3 text-[0.6rem] leading-relaxed text-white/30">
              Campione: ultima partita conclusa{recent?.date ? ` (${new Date(recent.date).toLocaleDateString("it-IT")})` : ""}.
              Coordinate reali del play-by-play, proiettate sul campo NBA.
            </p>
          </Card>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------- actions --- */

export function ActionsPanel({ analysis }: { analysis: GameAnalysis }) {
  const home = analysis.homeRecent?.pbp.playTypes ?? [];
  const away = analysis.awayRecent?.pbp.playTypes ?? [];
  const labels = [...new Set([...home.map((p) => p.label), ...away.map((p) => p.label)])];
  const rows = labels
    .map((label) => {
      const h = home.find((p) => p.label === label);
      const a = away.find((p) => p.label === label);
      return { label, h, a, total: (h?.attempts ?? 0) + (a?.attempts ?? 0) };
    })
    .filter((r) => r.total > 0)
    .sort((x, y) => y.total - x.total);

  if (!rows.length) {
    return <Empty title="Nessuna azione disponibile" hint="Serve almeno una partita con play-by-play." />;
  }

  return (
    <Card padded={false} className="overflow-hidden">
      <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-2 border-b border-white/8 px-4 py-2.5 text-[0.6rem] uppercase tracking-wider text-fog">
        <span>Azione</span>
        <span className="text-right">{analysis.game.home.abbr}</span>
        <span className="text-right">{analysis.game.away.abbr}</span>
      </div>
      <div className="divide-y divide-white/5">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[1.4fr_1fr_1fr] items-center gap-2 px-4 py-2.5">
            <div>
              <div className="text-[0.78rem] font-medium text-white">{r.label}</div>
              <div className="mono text-[0.58rem] text-white/30">
                {r.total} tentativi nel campione
              </div>
            </div>
            <div className="text-right">
              <div className="mono text-[0.78rem] text-white">
                {r.h ? `${r.h.makes}/${r.h.attempts}` : "—"}
              </div>
              <div className="mono text-[0.58rem] text-fog">{r.h ? `${r.h.ppp.toFixed(2)} ppp` : ""}</div>
            </div>
            <div className="text-right">
              <div className="mono text-[0.78rem] text-white">
                {r.a ? `${r.a.makes}/${r.a.attempts}` : "—"}
              </div>
              <div className="mono text-[0.58rem] text-fog">{r.a ? `${r.a.ppp.toFixed(2)} ppp` : ""}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="border-t border-white/8 px-4 py-2.5 text-[0.6rem] text-white/30">
        PPP = punti per tentativo. Classificazione derivata dal tipo di tiro nel play-by-play.
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------- tactical --- */

export function TacticalPanel({ analysis }: { analysis: GameAnalysis }) {
  const sides = [
    { team: analysis.game.home, tac: analysis.tactical.home },
    { team: analysis.game.away, tac: analysis.tactical.away },
  ];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {sides.map(({ team, tac }) => (
        <Card key={team.id}>
          <div className="flex items-center gap-2">
            <TeamLogo src={team.logo} alt={team.abbr} size={22} />
            <span className="text-sm font-semibold text-white">{team.shortName}</span>
          </div>
          <p className="mt-2 text-[0.74rem] leading-relaxed text-white/55">{tac.identity}</p>
          <div className="mt-3 space-y-1.5">
            {tac.rows.map((r) => (
              <div key={r.key} className="flex items-start justify-between gap-3 rounded-lg px-1 py-1">
                <div>
                  <div className="text-[0.7rem] font-medium text-white/80">{r.label}</div>
                  <div className="text-[0.6rem] text-white/30">{r.note}</div>
                </div>
                <span
                  className={cn(
                    "mono shrink-0 text-[0.76rem] font-semibold",
                    r.tone === "up" ? "text-lime" : r.tone === "down" ? "text-rose" : "text-white/70",
                  )}
                >
                  {r.value}
                </span>
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------- injuries --- */

export function InjuriesPanel({ analysis }: { analysis: GameAnalysis }) {
  const sides = [analysis.game.home, analysis.game.away];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {sides.map((team) => {
        const list = analysis.injuries.filter((i) => i.teamId === team.id);
        return (
          <Card key={team.id} padded={false} className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-white/8 px-4 py-3">
              <TeamLogo src={team.logo} alt={team.abbr} size={22} />
              <span className="text-sm font-semibold text-white">{team.shortName}</span>
              <Chip tone={list.length ? "amber" : "mint"} className="ml-auto">
                {list.length ? `${list.length} in report` : "nessuno"}
              </Chip>
            </div>
            {list.length ? (
              <ul className="divide-y divide-white/5">
                {list.map((i) => {
                  const share = (i as typeof i & { recentShare?: number }).recentShare ?? 0;
                  return (
                    <li key={i.athleteId} className="flex items-start gap-3 px-4 py-3">
                      <TeamLogo src={i.headshot} alt={i.name} size={28} />
                      <div className="min-w-0 flex-1">
                        <div className="text-[0.78rem] font-medium text-white">{i.name}</div>
                        <div className="text-[0.62rem] text-fog">
                          {i.position ?? "—"}
                          {share > 0 ? ` · ${(share * 100).toFixed(0)}% dei punti nell'ultima gara` : ""}
                        </div>
                      </div>
                      <Chip tone={/out|suspension/i.test(i.status) ? "rose" : "amber"}>{i.status}</Chip>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="px-4 py-6 text-center text-[0.72rem] text-fog">
                Nessun giocatore nel report infortuni ESPN.
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------ contracts --- */

export function ContractsPanel({ analysis }: { analysis: GameAnalysis }) {
  if (!analysis.contracts.length) {
    return <Empty title="Dati contrattuali non disponibili" hint="Il roster ESPN non espone i salari per questa stagione." />;
  }
  return (
    <Card padded={false} className="overflow-hidden">
      <div className="hidden grid-cols-[2fr_0.6fr_0.7fr_0.9fr_0.7fr_1fr] gap-2 border-b border-white/8 px-4 py-2.5 text-[0.6rem] uppercase tracking-wider text-fog sm:grid">
        <span>Giocatore</span>
        <span>Squadra</span>
        <span>Ruolo</span>
        <span className="text-right">Salario</span>
        <span className="text-right">Anni</span>
        <span>Note</span>
      </div>
      <div className="divide-y divide-white/5">
        {analysis.contracts.map((c) => (
          <Link
            key={`${c.teamAbbr}-${c.id}`}
            href={`/nba/player/${c.id}`}
            className="grid grid-cols-2 gap-2 px-4 py-2.5 transition hover:bg-white/[0.03] sm:grid-cols-[2fr_0.6fr_0.7fr_0.9fr_0.7fr_1fr] sm:items-center"
          >
            <div className="flex items-center gap-2">
              <TeamLogo src={c.headshot} alt={c.name} size={24} />
              <span className="truncate text-[0.78rem] font-medium text-white">{c.name}</span>
            </div>
            <span className="mono text-[0.7rem] text-fog">{c.teamAbbr}</span>
            <span className="mono text-[0.7rem] text-white/70">{c.position ?? "—"}</span>
            <span className="mono text-right text-[0.78rem] font-semibold text-lime">{fmtSalary(c.salary)}</span>
            <span className="mono text-right text-[0.7rem] text-white/70">{c.yearsRemaining ?? "—"}</span>
            <span className="text-[0.62rem] text-fog">
              {c.optionType === 1 ? "player option" : c.optionType === 2 ? "team option" : c.experience ? `${c.experience} anni NBA` : "—"}
            </span>
          </Link>
        ))}
      </div>
      <div className="border-t border-white/8 px-4 py-2.5 text-[0.6rem] text-white/30">
        Salari della stagione corrente dal roster ESPN. Clicca un giocatore per storico contrattuale e heat map personale.
      </div>
    </Card>
  );
}

/* -------------------------------------------------------------- market ---- */

export function MarketPanel({ analysis }: { analysis: GameAnalysis }) {
  if (!analysis.markets.length) {
    return <Empty title="Quote non disponibili" hint="ESPN non espone il mercato per questa partita." />;
  }
  const fairSpread = -analysis.projection.margin;

  return (
    <Card padded={false} className="overflow-hidden">
      <div className="grid grid-cols-[1.2fr_1.1fr_1.1fr_1fr] gap-2 border-b border-white/8 px-4 py-2.5 text-[0.58rem] uppercase tracking-wider text-fog">
        <span>Book</span>
        <span className="text-right">Spread (casa)</span>
        <span className="text-right">Totale</span>
        <span className="text-right">ML (EU)</span>
      </div>
      <div className="divide-y divide-white/5">
        {analysis.markets.map((m, i) => (
          <div key={`${m.provider}-${i}`} className="grid grid-cols-[1.2fr_1.1fr_1.1fr_1fr] items-center gap-2 px-4 py-3">
            <span className="truncate text-[0.75rem] font-medium text-white">{m.provider}</span>
            <span className="mono text-right text-[0.72rem] text-white/75">
              {typeof m.spread === "number" ? `${m.spread > 0 ? "+" : ""}${m.spread}` : "—"}{" "}
              <span className="text-white/35">({fmtOdds(m.homeSpreadOdds)})</span>
            </span>
            <span className="mono text-right text-[0.72rem] text-white/75">
              {m.total ?? "—"} <span className="text-white/35">({fmtOdds(m.overOdds)})</span>
            </span>
            <span className="mono text-right text-[0.7rem] text-white/60">
              {fmtOdds(m.homeML)} / {fmtOdds(m.awayML)}
            </span>
          </div>
        ))}
        <div className="grid grid-cols-[1.2fr_1.1fr_1.1fr_1fr] items-center gap-2 bg-lime/[0.04] px-4 py-3">
          <span className="text-[0.7rem] font-semibold text-lime">Linea equa del modello</span>
          <span className="mono text-right text-[0.72rem] font-semibold text-lime">
            {fairSpread > 0 ? "+" : ""}
            {fairSpread.toFixed(1)}
          </span>
          <span className="mono text-right text-[0.72rem] font-semibold text-lime">{analysis.projection.total.toFixed(1)}</span>
          <span className="mono text-right text-[0.7rem] text-lime/70">
            {fmtPct(analysis.projection.homeProb, 0)}
          </span>
        </div>
      </div>
      <div className="border-t border-white/8 px-4 py-2.5 text-[0.6rem] leading-relaxed text-white/30">
Quote tra parentesi = quota europea (decimale, es. 1.91). La “linea equa” è lo spread/totale a cui il modello darebbe il 50%:
        se la linea del book è più generosa, nasce l&apos;edge.
      </div>
    </Card>
  );
}

export function PicksPanel({ analysis }: { analysis: GameAnalysis }) {
  if (!analysis.picks.length) {
    return (
      <Callout tone="amber">
        Nessun lato offre valore atteso positivo: il modello considera il mercato più preciso di sé su questa partita. Il
        modo migliore di giocare questo edge è non giocare.
      </Callout>
    );
  }
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {analysis.picks.slice(0, 6).map((p) => (
        <div key={`${p.kind}-${p.label}-${p.provider}`} className="card p-4">
          <div className="flex items-center justify-between">
            <Chip tone={p.rating === "Forte" ? "lime" : p.rating === "Solido" ? "cyan" : "neutral"}>{p.rating}</Chip>
            <span className="text-[0.6rem] uppercase tracking-wider text-fog">{p.provider}</span>
          </div>
          <div className="mt-2.5 text-[1rem] font-semibold text-white">{p.label}</div>
          <div className="mono mt-0.5 text-[0.66rem] text-fog">
            quota {fmtOdds(p.american)} · implied {fmtPct(p.implied, 1)}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Stat label="Prob." value={fmtPct(p.prob, 0)} tone="lime" />
            <Stat label="EV" value={`+${(p.ev * 100).toFixed(1)}%`} tone="lime" />
            <Stat label="Stake" value={`${p.stake}%`} />
          </div>
          <div className="mt-3 space-y-1">
            <div className="flex items-center justify-between text-[0.58rem] text-fog">
              <span>confidenza</span>
              <span className="mono">{p.confidence}/100</span>
            </div>
            <Meter value={p.confidence} tone={p.rating === "Forte" ? "lime" : "cyan"} />
          </div>
          <p className="mt-2.5 text-[0.68rem] leading-relaxed text-white/45">{p.rationale}</p>
          <Bet365Button
            href={bet365Url()}
            label={p.label}
            gameLabel={p.gameLabel}
            odds={fmtOdds(p.american)}
            compact
          />
        </div>
      ))}
    </div>
  );
}

