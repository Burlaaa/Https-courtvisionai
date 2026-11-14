import Link from "next/link";
import { getLeagueTable } from "@/lib/league";
import { getPlayerIndex, getPlayerProfile } from "@/lib/player";
import { getOpponentShooting, getStatLeaders, getTeamSchedule, parseResults } from "@/lib/euroleague";
import { ComparePicker, type CompareOption } from "@/components/compare-picker";
import { CompareBars, CompareTrend } from "@/components/charts";
import { Callout, Card, Chip, Empty, SectionTitle, Stat, TeamLogo } from "@/components/ui";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Confronta · CourtVision AI",
  description:
    "Confronto testa a testa tra due squadre o due giocatori EuroLeague con le stesse metriche delle schede: rating, tiro, forma e andamento.",
};

type SearchParams = { searchParams: Promise<{ mode?: string; a?: string; b?: string }> };

interface Metric {
  label: string;
  a: number;
  b: number;
  format?: (v: number) => string;
  higherBetter?: boolean;
}

const one = (v: number) => v.toFixed(1);
const two = (v: number) => v.toFixed(2);
const pct = (v: number) => `${v.toFixed(1)}%`;

function winner(metric: Metric, side: "a" | "b"): boolean {
  const better = metric.higherBetter === false ? metric.a < metric.b : metric.a > metric.b;
  return side === "a" ? better : !better;
}

export default async function ComparePage({ searchParams }: SearchParams) {
  const sp = await searchParams;
  const mode = sp.mode === "player" ? "player" : "team";

  const table = await getLeagueTable();
  const standings = [...table.teams].sort((x, y) => y.season.winPct - x.season.winPct || y.netRtg - x.netRtg);
  const teamOptions: CompareOption[] = standings.map((m) => ({
    id: m.team.id,
    label: m.team.shortName,
    sub: `${m.season.wins}-${m.season.losses}`,
  }));

  let playerOptions: CompareOption[] = [];
  let leaders: Awaited<ReturnType<typeof getStatLeaders>> = [];
  if (mode === "player") {
    const [index, top] = await Promise.all([getPlayerIndex(), getStatLeaders("offensive.avgPoints", 24)]);
    leaders = top;
    playerOptions = index
      .map((p) => ({ id: p.id, label: p.name, sub: p.teamAbbr }))
      .sort((x, y) => x.label.localeCompare(y.label));
  }

  const fallbackA = mode === "team" ? standings[0]?.team.id : leaders[0]?.id;
  const fallbackB = mode === "team" ? standings[1]?.team.id : leaders[1]?.id;
  const valid = mode === "team" ? new Set(teamOptions.map((o) => o.id)) : new Set(playerOptions.map((o) => o.id));
  let a = sp.a && valid.has(sp.a) ? sp.a : fallbackA;
  let b = sp.b && valid.has(sp.b) ? sp.b : fallbackB;
  if (a && b && a === b) b = mode === "team" ? standings[2]?.team.id : leaders[2]?.id;

  if (!a || !b) {
    return (
      <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
        <Empty title="Dati insufficienti per il confronto" hint="Servono almeno due squadre o due giocatori con statistiche." />
      </main>
    );
  }

  /* ---------------------------------------------------------------- teams -- */
  if (mode === "team") {
    const m1 = table.byId[a];
    const m2 = table.byId[b];
    if (!m1 || !m2) {
      return (
        <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
          <Empty title="Squadra non trovata" hint="Scegli due squadre dal selettore." />
        </main>
      );
    }

    const [schedule1, schedule2, opp1, opp2] = await Promise.all([
      getTeamSchedule(a),
      getTeamSchedule(b),
      getOpponentShooting(a),
      getOpponentShooting(b),
    ]);
    const results1 = parseResults(schedule1, a, 8).reverse();
    const results2 = parseResults(schedule2, b, 8).reverse();

    const metrics: Metric[] = [
      { label: "Offensive rating", a: m1.offRtg, b: m2.offRtg, format: one, higherBetter: true },
      { label: "Net rating", a: m1.netRtg, b: m2.netRtg, format: one, higherBetter: true },
      { label: "Possessi a gara", a: m1.pace, b: m2.pace, format: one, higherBetter: true },
      { label: "Punti fatti", a: m1.pf, b: m2.pf, format: one, higherBetter: true },
      { label: "Rimbalzi", a: m1.rebounds, b: m2.rebounds, format: one, higherBetter: true },
      { label: "Assist", a: m1.assists, b: m2.assists, format: one, higherBetter: true },
      { label: "Palle perse %", a: m1.tovPct * 100, b: m2.tovPct * 100, format: pct, higherBetter: false },
      { label: "Assist / palle perse", a: m1.astTo, b: m2.astTo, format: two, higherBetter: true },
    ];

    const shooting: Metric[] = [
      { label: "FG%", a: m1.fgPct * 100, b: m2.fgPct * 100, format: pct, higherBetter: true },
      { label: "3P%", a: m1.threePct * 100, b: m2.threePct * 100, format: pct, higherBetter: true },
      { label: "FT%", a: m1.ftPct * 100, b: m2.ftPct * 100, format: pct, higherBetter: true },
      { label: "eFG%", a: m1.efg * 100, b: m2.efg * 100, format: pct, higherBetter: true },
      { label: "TS%", a: m1.ts * 100, b: m2.ts * 100, format: pct, higherBetter: true },
      { label: "Tiri da 3 / tiri", a: m1.threeRate * 100, b: m2.threeRate * 100, format: pct, higherBetter: true },
      { label: "FT rate", a: m1.ftRate * 100, b: m2.ftRate * 100, format: pct, higherBetter: true },
    ];

    const defense: Metric[] = [
      { label: "Defensive rating", a: m1.defRtg, b: m2.defRtg, format: one, higherBetter: false },
      { label: "Punti subiti", a: m1.pa, b: m2.pa, format: one, higherBetter: false },
      { label: "FG% concesso", a: opp1.fgPct, b: opp2.fgPct, format: pct, higherBetter: false },
      { label: "3P% concesso", a: opp1.threePct, b: opp2.threePct, format: pct, higherBetter: false },
      { label: "Palle rubate", a: m1.steals, b: m2.steals, format: one, higherBetter: true },
      { label: "Stoppate", a: m1.blocks, b: m2.blocks, format: one, higherBetter: true },
      { label: "Pressione (STL+BLK)", a: m1.steals + m1.blocks, b: m2.steals + m2.blocks, format: one, higherBetter: true },
      { label: "Rimbalzi difensivi", a: m1.drb, b: m2.drb, format: one, higherBetter: true },
      { label: "Falli", a: m1.fouls, b: m2.fouls, format: one, higherBetter: false },
    ];

    const winsA = [...metrics, ...shooting, ...defense].filter((m) => winner(m, "a")).length;
    const total = metrics.length + shooting.length + defense.length;

    return (
      <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="label">Confronto · EuroLeague 2026-27</div>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">
              {m1.team.shortName} <span className="text-white/25">vs</span> {m2.team.shortName}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">
              Stesse metriche della scheda squadra, affiancate: rating per 100 possessi, efficienza al tiro, difesa,
              ritmo, forma recente e andamento delle ultime otto gare.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Categorie vinte" value={`${winsA} / ${total}`} tone="lime" sub={m1.team.abbr} />
            <Stat label="Categorie vinte" value={`${total - winsA} / ${total}`} sub={m2.team.abbr} />
            <Stat label="Differenza" value={`${(m1.netRtg - m2.netRtg > 0 ? "+" : "") + (m1.netRtg - m2.netRtg).toFixed(1)}`} />
            <Stat label="Stagione" value={`${m1.season.wins}-${m1.season.losses} / ${m2.season.wins}-${m2.season.losses}`} />
          </div>
        </div>

        <ComparePicker mode="team" a={a} b={b} teams={teamOptions} />

        <section className="mt-6 grid gap-3 sm:grid-cols-2">
          {[m1, m2].map((m, i) => (
            <Card key={m.team.id}>
              <div className="flex items-center gap-3">
                <TeamLogo src={m.team.logo} alt={m.team.abbr} size={44} />
                <div className="min-w-0">
                  <div className="truncate text-base font-semibold text-white">{m.team.name}</div>
                  <div className="mono text-[0.62rem] text-fog">
                    {m.season.wins}-{m.season.losses} · {i === 0 ? "primo" : "secondo"} ·{" "}
                    {table.pi[m.team.id] ? `PI ${table.pi[m.team.id]}` : "PI —"}
                  </div>
                </div>
                <Link
                  href={`/team/${m.team.id}`}
                  className="ml-auto shrink-0 text-[0.62rem] text-lime/80 hover:text-lime"
                >
                  scheda →
                </Link>
              </div>
              <div className="mono mt-3 flex flex-wrap gap-1.5">
                {(i === 0 ? results1 : results2)
                  .slice(-5)
                  .map((r) => (
                    <Chip key={r.gameId} tone={r.won ? "lime" : "rose"}>
                      {r.won ? "V" : "P"}
                    </Chip>
                  ))}
                {!(i === 0 ? results1 : results2).length && <Chip tone="neutral">nessuna gara</Chip>}
              </div>
            </Card>
          ))}
        </section>

        <section className="mt-8">
          <SectionTitle
            kicker="Metriche"
            title="Produzione, tiro e difesa"
            hint="Per DRtg, punti subiti, falli e palle perse % un valore più basso è migliore."
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CompareBars
                items={metrics.map((m) => ({ label: m.label, a: m.a, b: m.b, format: m.format }))}
                nameA={m1.team.shortName}
                nameB={m2.team.shortName}
              />
            </Card>
            <Card>
              <div className="label">Efficienza al tiro</div>
              <CompareBars
                items={shooting.map((m) => ({ label: m.label, a: m.a, b: m.b, format: m.format }))}
                nameA={m1.team.shortName}
                nameB={m2.team.shortName}
              />
            </Card>
            <Card>
              <div className="label">Difesa</div>
              <CompareBars
                items={defense.map((m) => ({ label: m.label, a: m.a, b: m.b, format: m.format }))}
                nameA={m1.team.shortName}
                nameB={m2.team.shortName}
              />
              <div className="mt-4 border-t border-white/5 pt-3 text-[0.6rem] leading-relaxed text-white/30">
                DRtg, punti subiti e percentuali concesse più basse sono migliori, come i falli. FG% e 3P% concessi sono
                calcolati sui box score di tutte le gare giocate: dicono quanto tira bene chi affronta questa difesa.
              </div>
            </Card>
          </div>
        </section>

        <section className="mt-8">
          <SectionTitle
            kicker="Andamento"
            title="Punti segnati nelle ultime 8 gare"
            hint="Da sinistra la gara più vecchia alla più recente. Ogni squadra segue il proprio calendario."
          />
          <Card>
            <CompareTrend
              labels={["G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8"]}
              a={results1.map((r) => r.teamScore)}
              b={results2.map((r) => r.teamScore)}
              nameA={`${m1.team.shortName} · ${results1.length} gare`}
              nameB={`${m2.team.shortName} · ${results2.length} gare`}
            />
          </Card>
        </section>

        <div className="mt-6">
          <Callout tone="neutral">
            I rating sono calcolati dalle statistiche ufficiali di squadra della stagione in corso: con poche gare giocate
            restano rumorosi. Il confronto descrive il profilo delle due squadre, non pronostica l&apos;esito di un
            eventuale testa a testa.
          </Callout>
        </div>
      </main>
    );
  }

  /* -------------------------------------------------------------- players -- */
  const [p1, p2] = await Promise.all([getPlayerProfile(a), getPlayerProfile(b)]);
  if (!p1 || !p2) {
    return (
      <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
        <Empty title="Giocatore non trovato" hint="Scegli due giocatori dal selettore." />
      </main>
    );
  }

  const s1 = p1.season;
  const s2 = p2.season;

  const metrics: Metric[] = [
    { label: "Punti", a: s1?.pts ?? 0, b: s2?.pts ?? 0, higherBetter: true },
    { label: "Rimbalzi", a: s1?.reb ?? 0, b: s2?.reb ?? 0, higherBetter: true },
    { label: "Assist", a: s1?.ast ?? 0, b: s2?.ast ?? 0, higherBetter: true },
    { label: "Palle perse", a: s1?.tov ?? 0, b: s2?.tov ?? 0, higherBetter: false },
    { label: "Minuti", a: s1?.min ?? 0, b: s2?.min ?? 0, higherBetter: true },
    { label: "Punti / 36′", a: s1 && s1.min > 0 ? (s1.pts / s1.min) * 36 : 0, b: s2 && s2.min > 0 ? (s2.pts / s2.min) * 36 : 0, higherBetter: true },
    { label: "Performance Index", a: p1.pi ?? 0, b: p2.pi ?? 0, format: (v) => v.toFixed(0), higherBetter: true },
  ];

  const shooting: Metric[] = [
    { label: "FG%", a: s1?.fgPct ?? 0, b: s2?.fgPct ?? 0, format: pct, higherBetter: true },
    { label: "3P%", a: s1?.tpPct ?? 0, b: s2?.tpPct ?? 0, format: pct, higherBetter: true },
    { label: "FT%", a: s1?.ftPct ?? 0, b: s2?.ftPct ?? 0, format: pct, higherBetter: true },
  ];

  const defense: Metric[] = [
    { label: "Rubate", a: s1?.stl ?? 0, b: s2?.stl ?? 0, higherBetter: true },
    { label: "Stoppate", a: s1?.blk ?? 0, b: s2?.blk ?? 0, higherBetter: true },
    { label: "Rubate + stoppate", a: (s1?.stl ?? 0) + (s1?.blk ?? 0), b: (s2?.stl ?? 0) + (s2?.blk ?? 0), higherBetter: true },
    { label: "Falli", a: s1?.pf ?? 0, b: s2?.pf ?? 0, higherBetter: false },
  ];

  const winsA = [...metrics, ...shooting, ...defense].filter((m) => winner(m, "a")).length;
  const total = metrics.length + shooting.length + defense.length;

  const games1 = [...p1.games].slice(0, 8).reverse();
  const games2 = [...p2.games].slice(0, 8).reverse();

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Confronto · EuroLeague 2026-27</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">
            {p1.shortName} <span className="text-white/25">vs</span> {p2.shortName}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">
            Stesse metriche della scheda giocatore, affiancate: produzione, efficienza al tiro, difesa, PI e andamento
            delle ultime otto gare.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Categorie vinte" value={`${winsA} / ${total}`} tone="lime" sub={p1.teamAbbr} />
          <Stat label="Categorie vinte" value={`${total - winsA} / ${total}`} sub={p2.teamAbbr} />
          <Stat label="Gare" value={`${s1?.gp ?? 0} / ${s2?.gp ?? 0}`} />
        </div>
      </div>

      <ComparePicker mode="player" a={a} b={b} players={playerOptions} />

      <section className="mt-6 grid gap-3 sm:grid-cols-2">
        {[p1, p2].map((p) => (
          <Card key={p.id}>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5">
                {p.headshot ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.headshot} alt={p.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs font-bold text-white/40">
                    {p.name.slice(0, 2)}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <div className="truncate text-base font-semibold text-white">{p.name}</div>
                <div className="mono text-[0.62rem] text-fog">
                  {p.teamAbbr ?? "—"} · {p.position ?? "—"} · {p.season?.gp ?? 0} gare
                </div>
              </div>
              <Link href={`/player/${p.id}`} className="ml-auto shrink-0 text-[0.62rem] text-lime/80 hover:text-lime">
                scheda →
              </Link>
            </div>
          </Card>
        ))}
      </section>

      <section className="mt-8">
        <SectionTitle kicker="Metriche" title="Produzione e impatto" hint="Palle perse: un valore più basso è migliore. Il PI è normalizzato 0-100." />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CompareBars
              items={metrics.map((m) => ({ label: m.label, a: m.a, b: m.b, format: m.format }))}
              nameA={p1.shortName}
              nameB={p2.shortName}
            />
          </Card>
          <Card>
            <div className="label">Efficienza al tiro</div>
            <CompareBars
              items={shooting.map((m) => ({ label: m.label, a: m.a, b: m.b, format: m.format }))}
              nameA={p1.shortName}
              nameB={p2.shortName}
            />
            <div className="mt-4 border-t border-white/5 pt-3 text-[0.6rem] leading-relaxed text-white/30">
              Percentuali di stagione dalla scheda EuroLeague. Con pochi tiri tentati le percentuali sono instabili.
            </div>
          </Card>
          <Card>
            <div className="label">Difesa</div>
            <CompareBars
              items={defense.map((m) => ({ label: m.label, a: m.a, b: m.b, format: m.format }))}
              nameA={p1.shortName}
              nameB={p2.shortName}
            />
            <div className="mt-4 border-t border-white/5 pt-3 text-[0.6rem] leading-relaxed text-white/30">
              Rubate e stoppate dipendono anche da minuti e ruolo; i falli più bassi sono meglio.
            </div>
          </Card>
        </div>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Andamento"
          title="Punti nelle ultime 8 gare"
          hint="Da sinistra la gara più vecchia alla più recente. Ogni giocatore segue il proprio calendario."
        />
        <Card>
          <CompareTrend
            labels={["G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8"]}
            a={games1.map((g) => g.pts)}
            b={games2.map((g) => g.pts)}
            nameA={`${p1.shortName} · ${games1.length} gare`}
            nameB={`${p2.shortName} · ${games2.length} gare`}
          />
        </Card>
      </section>

      <div className="mt-6">
        <Callout tone="neutral">
          Le medie arrivano dal game log EuroLeague e dalle statistiche di stagione. Con poche gare il confronto è
          indicativo; il PI è descrittivo e non una previsione di rendimento.
        </Callout>
      </div>
    </main>
  );
}
