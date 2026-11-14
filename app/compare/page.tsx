import Link from "next/link";
import { getLeagueTable, type TeamRankings } from "@/lib/league";
import { getPlayerIndex, getPlayerProfile, type PlayerIndexEntry, type PlayerSeason } from "@/lib/player";
import { fmtSalary } from "@/lib/format";
import type { TeamMetrics } from "@/lib/analytics";
import { CompareBars, CompareRadar, countWins, type CompareAxis, type CompareMetric } from "@/components/compare";
import { Card, Chip, Empty, SectionTitle, Stat, TeamLogo } from "@/components/ui";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;
type PageProps = { searchParams: Promise<SearchParams> };
type Mode = "teams" | "players";

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function resolvePair(ids: string[], a?: string, b?: string): [string, string] {
  const unique = [...new Set(ids)].filter(Boolean);
  if (!unique.length) return ["", ""];
  const left = a && unique.includes(a) ? a : unique[0];
  const right = b && unique.includes(b) && b !== left ? b : unique.find((id) => id !== left) ?? left;
  return [left, right];
}

function signed(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
}

function tabClass(active: boolean): string {
  return `rounded-full border px-4 py-2 text-sm font-semibold transition ${
    active
      ? "border-lime/30 bg-lime/10 text-lime"
      : "border-white/10 bg-white/[0.02] text-white/55 hover:border-white/20 hover:text-white"
  }`;
}

function ComparePicker({
  mode,
  aId,
  bId,
  options,
  leftLabel,
  rightLabel,
}: {
  mode: Mode;
  aId: string;
  bId: string;
  options: { id: string; label: string }[];
  leftLabel: string;
  rightLabel: string;
}) {
  return (
    <form method="get" action="/compare" className="card mt-4 p-4">
      <input type="hidden" name="mode" value={mode} />
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] md:items-end">
        <label className="block">
          <span className="label">{leftLabel}</span>
          <select
            name="a"
            defaultValue={aId}
            className="mt-1 w-full rounded-xl border border-white/10 bg-[#0b0e14] px-3 py-2.5 text-sm text-white outline-none transition focus:border-lime/40"
          >
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <div className="hidden pb-2 text-center md:block">
          <span className="mono text-[0.7rem] text-fog">VS</span>
        </div>
        <label className="block">
          <span className="label">{rightLabel}</span>
          <select
            name="b"
            defaultValue={bId}
            className="mt-1 w-full rounded-xl border border-white/10 bg-[#0b0e14] px-3 py-2.5 text-sm text-white outline-none transition focus:border-lime/40"
          >
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary h-[42px] flex-1 md:flex-none">
            Confronta
          </button>
          <Link href={`/compare?mode=${mode}&a=${bId}&b=${aId}`} className="btn h-[42px]">
            Inverti
          </Link>
        </div>
      </div>
    </form>
  );
}

function TeamCard({
  metrics,
  rankings,
  pi,
}: {
  metrics: TeamMetrics;
  rankings: TeamRankings | undefined;
  pi: number | undefined;
}) {
  return (
    <Card className="h-full">
      <div className="flex items-center gap-3">
        <TeamLogo src={metrics.team.logo} alt={metrics.team.abbr} size={46} />
        <div className="min-w-0">
          <div className="truncate text-lg font-semibold tracking-tight text-white">{metrics.team.shortName}</div>
          <div className="mono text-[0.62rem] text-fog">
            {metrics.season.wins}-{metrics.season.losses} · {metrics.team.abbr}
          </div>
        </div>
        <div className="ml-auto text-right">
          <div className="label">PI</div>
          <div className="mono text-2xl font-bold text-lime">{pi ?? "—"}</div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat label="Net" value={signed(metrics.netRtg)} tone={metrics.netRtg > 0 ? "lime" : "rose"} />
        <Stat label="ORtg" value={metrics.offRtg.toFixed(1)} />
        <Stat label="DRtg" value={metrics.defRtg.toFixed(1)} />
      </div>
      {rankings && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Chip tone="neutral">Net #{rankings.netRtg.rank}</Chip>
          <Chip tone="neutral">Tiro #{rankings.efg.rank}</Chip>
          <Chip tone="neutral">Ritmo #{rankings.pace.rank}</Chip>
        </div>
      )}
    </Card>
  );
}

function TeamMetricRows(a: TeamMetrics, b: TeamMetrics): CompareMetric[] {
  return [
    { label: "Net rating", left: a.netRtg, right: b.netRtg, format: "signed", hint: "punti per 100 possessi" },
    { label: "Offensive rating", left: a.offRtg, right: b.offRtg, format: "one", hint: "efficienza offensiva" },
    {
      label: "Defensive rating",
      left: a.defRtg,
      right: b.defRtg,
      format: "one",
      higherBetter: false,
      hint: "più basso è meglio",
    },
    { label: "eFG%", left: a.efg, right: b.efg, format: "percent", hint: "efficienza reale al tiro" },
    {
      label: "Palle perse",
      left: a.tovPct,
      right: b.tovPct,
      format: "percent",
      higherBetter: false,
      hint: "percentuale sui possessi: meno è meglio",
    },
    { label: "AST/TO", left: a.astTo, right: b.astTo, format: "two", hint: "circolazione palla" },
    { label: "Rimbalzi offensivi", left: a.orb, right: b.orb, format: "one", hint: "media a partita" },
    { label: "Ritmo", left: a.pace, right: b.pace, format: "one", hint: "possessi per 48 minuti" },
  ];
}

function TeamAxes(a: TeamMetrics, b: TeamMetrics, ra: TeamRankings, rb: TeamRankings): CompareAxis[] {
  const axes: { label: string; left: number; right: number }[] = [
    { label: "Attacco", left: ra.offRtg.pct * 100, right: rb.offRtg.pct * 100 },
    { label: "Difesa", left: ra.defRtg.pct * 100, right: rb.defRtg.pct * 100 },
    { label: "Tiro", left: ra.efg.pct * 100, right: rb.efg.pct * 100 },
    { label: "Palla", left: ra.tovPct.pct * 100, right: rb.tovPct.pct * 100 },
    { label: "Rimbalzi", left: ra.orb.pct * 100, right: rb.orb.pct * 100 },
    { label: "Ritmo", left: ra.pace.pct * 100, right: rb.pace.pct * 100 },
  ];
  // Keep the parameters meaningful even if a future league table adds axes;
  // the current radar intentionally uses six percentile dimensions.
  void a;
  void b;
  return axes;
}

async function TeamsCompare({ sp }: { sp: SearchParams }) {
  const table = await getLeagueTable();
  const teams = table.teams;
  if (teams.length < 2) {
    return <Empty title="Servono almeno due squadre" hint="Il feed ESPN non ha abbastanza dati per un confronto." />;
  }

  const ids = teams.map((team) => team.team.id);
  const [aId, bId] = resolvePair(ids, first(sp.a), first(sp.b));
  const a = table.byId[aId];
  const b = table.byId[bId];
  if (!a || !b) {
    return <Empty title="Squadre non disponibili" hint="Scegli due squadre dal selettore." />;
  }

  const options = teams.map((team) => ({
    id: team.team.id,
    label: `${team.team.shortName} (${team.team.abbr})`,
  }));
  const metrics = TeamMetricRows(a, b);
  const wins = countWins(metrics);
  const rankingsA = table.rankings[aId];
  const rankingsB = table.rankings[bId];
  const netDelta = a.netRtg - b.netRtg;

  return (
    <>
      <ComparePicker
        mode="teams"
        aId={aId}
        bId={bId}
        options={options}
        leftLabel="Squadra A"
        rightLabel="Squadra B"
      />

      <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-center">
        <TeamCard metrics={a} rankings={rankingsA} pi={table.pi[aId]} />
        <div className="flex items-center justify-center gap-3 py-1 lg:flex-col lg:gap-1">
          <span className="mono text-[0.7rem] uppercase tracking-[0.2em] text-fog">VS</span>
          <span className="mono text-2xl font-bold text-white">
            {wins.left}–{wins.right}
          </span>
          <span className="text-[0.58rem] uppercase tracking-wider text-white/30">confronti</span>
        </div>
        <TeamCard metrics={b} rankings={rankingsB} pi={table.pi[bId]} />
      </div>

      <section className="mt-5 grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <SectionTitle
            kicker="Profilo percentile"
            title="Forma della squadra"
            hint="100 = miglior squadra della lega nella voce. Le due superfici usano la stessa scala."
          />
          {rankingsA && rankingsB ? (
            <>
              <CompareRadar
                axes={TeamAxes(a, b, rankingsA, rankingsB)}
                leftLabel={a.team.abbr}
                rightLabel={b.team.abbr}
              />
              <p className="mt-2 text-center text-[0.6rem] text-white/30">
                Percentili sulle 30 squadre · difesa e palle perse sono già orientate “più alto = meglio”.
              </p>
            </>
          ) : (
            <Empty title="Radar non disponibile" hint="Percentili di lega non disponibili per una delle due squadre." />
          )}
        </Card>

        <Card>
          <SectionTitle
            kicker="Testa a testa"
            title={`${a.team.abbr} ${wins.left} — ${wins.right} ${b.team.abbr}`}
            hint={`Differenza Net Rating: ${signed(netDelta)} per ${a.team.abbr}. Verde e ciano indicano il lato migliore in ogni voce.`}
          />
          <CompareBars metrics={metrics} leftLabel={a.team.abbr} rightLabel={b.team.abbr} />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Stat label="PI" value={`${table.pi[aId] ?? "—"} / ${table.pi[bId] ?? "—"}`} tone="lime" />
            <Stat
              label="Vantaggio Net"
              value={signed(netDelta)}
              sub={netDelta > 0 ? a.team.abbr : netDelta < 0 ? b.team.abbr : "equilibrio"}
              tone={netDelta > 0 ? "lime" : netDelta < 0 ? "cyan" : "neutral"}
            />
          </div>
        </Card>
      </section>

      <Card className="mt-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <div className="label">Lettura rapida</div>
            <p className="mt-1 text-[0.72rem] leading-relaxed text-white/50">
              {wins.left === wins.right
                ? "Confronto equilibrato: nessuna squadra domina la maggioranza delle metriche."
                : `${wins.left > wins.right ? a.team.shortName : b.team.shortName} vince ${Math.max(
                    wins.left,
                    wins.right,
                  )} confronti su ${metrics.length}.`}
            </p>
          </div>
          <div>
            <div className="label">Cosa pesa</div>
            <p className="mt-1 text-[0.72rem] leading-relaxed text-white/50">
              Il Net Rating è la sintesi principale; attacco e difesa vanno letti insieme, non come pagelle separate.
            </p>
          </div>
          <div>
            <div className="label">Limite</div>
            <p className="mt-1 text-[0.72rem] leading-relaxed text-white/50">
              Fotografia stagionale: non incorpora infortuni, riposo o forma dell&apos;ultimo minuto.
            </p>
          </div>
        </div>
      </Card>
    </>
  );
}

function PlayerCard({ profile, entry }: { profile: NonNullable<Awaited<ReturnType<typeof getPlayerProfile>>>; entry?: PlayerIndexEntry }) {
  return (
    <Card className="h-full">
      <div className="flex items-center gap-3">
        <TeamLogo src={profile.headshot} alt={profile.name} size={54} />
        <div className="min-w-0">
          <div className="truncate text-lg font-semibold tracking-tight text-white">{profile.name}</div>
          <div className="mono text-[0.62rem] text-fog">
            {profile.teamAbbr ?? entry?.teamAbbr ?? "—"} · {profile.position ?? "—"} · {profile.age ?? "—"} anni
          </div>
        </div>
        <div className="ml-auto text-right">
          <div className="label">PI</div>
          <div className="mono text-2xl font-bold text-lime">{profile.pi ?? "—"}</div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat label="Partite" value={profile.season?.gp ?? "—"} />
        <Stat label="Minuti" value={profile.season ? `${profile.season.min.toFixed(1)}'` : "—"} />
        <Stat label="Salario" value={fmtSalary(entry?.salary)} />
      </div>
    </Card>
  );
}

function PlayerMetricRows(a: PlayerSeason, b: PlayerSeason): CompareMetric[] {
  return [
    { label: "Punti", left: a.pts, right: b.pts, format: "one", hint: "media a partita" },
    { label: "Rimbalzi", left: a.reb, right: b.reb, format: "one", hint: "media a partita" },
    { label: "Assist", left: a.ast, right: b.ast, format: "one", hint: "media a partita" },
    { label: "Rubate", left: a.stl, right: b.stl, format: "one", hint: "media a partita" },
    { label: "Stoppate", left: a.blk, right: b.blk, format: "one", hint: "media a partita" },
    {
      label: "Palle perse",
      left: a.tov,
      right: b.tov,
      format: "one",
      higherBetter: false,
      hint: "media a partita: meno è meglio",
    },
    { label: "FG%", left: a.fgPct / 100, right: b.fgPct / 100, format: "percent", hint: "precisione dal campo" },
    { label: "3P%", left: a.tpPct / 100, right: b.tpPct / 100, format: "percent", hint: "precisione dall'arco" },
  ];
}

function PlayerAxes(a: PlayerSeason, b: PlayerSeason): CompareAxis[] {
  const scale = (value: number, cap: number) => Math.max(0, Math.min(100, (value / cap) * 100));
  return [
    { label: "Punti", left: scale(a.pts, 32), right: scale(b.pts, 32) },
    { label: "Rimbalzi", left: scale(a.reb, 13), right: scale(b.reb, 13) },
    { label: "Assist", left: scale(a.ast, 10), right: scale(b.ast, 10) },
    { label: "Difesa", left: scale(a.stl + a.blk, 4), right: scale(b.stl + b.blk, 4) },
    { label: "Minuti", left: scale(a.min, 36), right: scale(b.min, 36) },
    { label: "Tiro", left: scale(a.fgPct, 65), right: scale(b.fgPct, 65) },
  ];
}

async function PlayersCompare({ sp }: { sp: SearchParams }) {
  const index = await getPlayerIndex();
  if (index.length < 2) {
    return <Empty title="Servono almeno due giocatori" hint="Il feed ESPN non ha abbastanza dati per un confronto." />;
  }

  const ids = index.map((player) => player.id);
  const [aId, bId] = resolvePair(ids, first(sp.a), first(sp.b));
  const [aProfile, bProfile] = await Promise.all([getPlayerProfile(aId), getPlayerProfile(bId)]);
  const aEntry = index.find((player) => player.id === aId);
  const bEntry = index.find((player) => player.id === bId);
  const options = [...index]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((player) => ({
      id: player.id,
      label: `${player.name} · ${player.teamAbbr || player.teamName}`,
    }));

  const picker = (
    <ComparePicker
      mode="players"
      aId={aId}
      bId={bId}
      options={options}
      leftLabel="Giocatore A"
      rightLabel="Giocatore B"
    />
  );

  if (!aProfile || !bProfile) {
    return (
      <>
        {picker}
        <div className="mt-4">
          <Empty
            title="Dati del giocatore non disponibili"
            hint="Il feed ESPN non ha restituito entrambi i profili. Riprova o scegli un altro giocatore."
          />
        </div>
      </>
    );
  }

  if (!aProfile.season || !bProfile.season) {
    return (
      <>
        {picker}
        <div className="mt-4">
          <Empty title="Statistiche stagionali non disponibili" hint="Uno dei due giocatori non ha ancora minuti registrati." />
        </div>
      </>
    );
  }

  const metrics = PlayerMetricRows(aProfile.season, bProfile.season);
  const wins = countWins(metrics);
  const piDelta = (aProfile.pi ?? 0) - (bProfile.pi ?? 0);

  return (
    <>
      {picker}

      <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-center">
        <PlayerCard profile={aProfile} entry={aEntry} />
        <div className="flex items-center justify-center gap-3 py-1 lg:flex-col lg:gap-1">
          <span className="mono text-[0.7rem] uppercase tracking-[0.2em] text-fog">VS</span>
          <span className="mono text-2xl font-bold text-white">
            {wins.left}–{wins.right}
          </span>
          <span className="text-[0.58rem] uppercase tracking-wider text-white/30">confronti</span>
        </div>
        <PlayerCard profile={bProfile} entry={bEntry} />
      </div>

      <section className="mt-5 grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <SectionTitle
            kicker="Profilo normalizzato"
            title="Impronta del giocatore"
            hint="Scala 0-100 su tetti fissi, non percentile di lega: serve a leggere la forma del profilo."
          />
          <CompareRadar
            axes={PlayerAxes(aProfile.season, bProfile.season)}
            leftLabel={aProfile.shortName}
            rightLabel={bProfile.shortName}
          />
          <p className="mt-2 text-center text-[0.6rem] text-white/30">
            Tetti: 32 punti, 13 rimbalzi, 10 assist, 4 stoppate+rubate, 36 minuti, 65% FG.
          </p>
        </Card>

        <Card>
          <SectionTitle
            kicker="Testa a testa"
            title={`${aProfile.shortName} ${wins.left} — ${wins.right} ${bProfile.shortName}`}
            hint={`Differenza PI: ${signed(piDelta)}. Le percentuali sono il punto di forza, non il volume.`}
          />
          <CompareBars
            metrics={metrics}
            leftLabel={aProfile.shortName}
            rightLabel={bProfile.shortName}
          />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Stat label="Performance Index" value={`${aProfile.pi ?? "—"} / ${bProfile.pi ?? "—"}`} tone="lime" />
            <Stat
              label="Vantaggio PI"
              value={signed(piDelta)}
              sub={piDelta > 0 ? aProfile.shortName : piDelta < 0 ? bProfile.shortName : "equilibrio"}
              tone={piDelta > 0 ? "lime" : piDelta < 0 ? "cyan" : "neutral"}
            />
          </div>
        </Card>
      </section>

      <Card className="mt-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <div className="label">Lettura rapida</div>
            <p className="mt-1 text-[0.72rem] leading-relaxed text-white/50">
              {wins.left === wins.right
                ? "Profili equilibrati: il confronto cambia in base al ruolo e al volume."
                : `${wins.left > wins.right ? aProfile.shortName : bProfile.shortName} vince ${Math.max(
                    wins.left,
                    wins.right,
                  )} confronti su ${metrics.length}.`}
            </p>
          </div>
          <div>
            <div className="label">Cosa pesa</div>
            <p className="mt-1 text-[0.72rem] leading-relaxed text-white/50">
              Il PI individuale pesa punti, rimbalzi, assist, difesa e palle perse; il radar mostra il profilo, non la
              gerarchia assoluta.
            </p>
          </div>
          <div>
            <div className="label">Limite</div>
            <p className="mt-1 text-[0.72rem] leading-relaxed text-white/50">
              Medie stagionali: non incorporano matchup, minuti recenti, infortuni o ruolo nel sistema.
            </p>
          </div>
        </div>
      </Card>
    </>
  );
}

export default async function ComparePage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const mode: Mode = first(sp.mode) === "players" ? "players" : "teams";

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="max-w-3xl">
        <div className="label">Confronta · NBA 2026-27</div>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">Due profili, un solo confronto</h1>
        <p className="mt-2 text-sm leading-relaxed text-white/50">
          Metti due squadre o due giocatori sullo stesso piano: percentili, metriche testa a testa, radar e differenze.
          I numeri restano quelli del feed ESPN; il confronto è una lettura, non una previsione.
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/compare?mode=teams" className={tabClass(mode === "teams")}>
          Squadre
        </Link>
        <Link href="/compare?mode=players" className={tabClass(mode === "players")}>
          Giocatori
        </Link>
      </div>

      {mode === "teams" ? <TeamsCompare sp={sp} /> : <PlayersCompare sp={sp} />}

      <p className="mt-5 text-[0.62rem] leading-relaxed text-white/30">
        I dati sono calcolati on-demand dal feed pubblico ESPN. I radar delle squadre usano percentili di lega; quelli
        dei giocatori usano tetti fissi e non sono una classifica. Le medie stagionali possono cambiare dopo ogni gara.
      </p>
    </main>
  );
}
