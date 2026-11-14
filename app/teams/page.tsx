import Link from "next/link";
import { getLeagueTable, piComponents } from "@/lib/league";
import { PerfGauge, PiBreakdown } from "@/components/perf";
import { Callout, Card, Chip, SectionTitle, Stat, TeamLogo } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function TeamsPage() {
  const table = await getLeagueTable();
  const teams = table.teams;
  const top = teams.slice(0, 5);

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Squadre · NBA 2026-27</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">Performance Index delle 30 squadre</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">
            Un unico numero per ordinare la lega: media pesata dei percentili di Net Rating, attacco, difesa, tiro,
            palle perse e rimbalzi offensivi. Clicca una squadra per il dossier completo.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/compare?mode=teams"
            className="rounded-full border border-lime/25 bg-lime/10 px-3 py-1.5 text-[0.72rem] font-semibold text-lime transition hover:border-lime/40"
          >
            Confronta squadre →
          </Link>
          <Chip tone="lime">{teams.length} squadre</Chip>
          <Chip tone="neutral">aggiornato {new Date(table.generatedAt).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}</Chip>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {top.map((m, i) => (
          <Link key={m.team.id} href={`/team/${m.team.id}`} className="group">
            <Card className="h-full transition group-hover:border-lime/30">
              <div className="flex items-center gap-2">
                <span className="mono text-[0.62rem] text-white/25">#{i + 1}</span>
                <TeamLogo src={m.team.logo} alt={m.team.abbr} size={26} />
                <span className="truncate text-[0.85rem] font-semibold text-white">{m.team.shortName}</span>
                <span className="mono ml-auto text-[0.62rem] text-fog">{m.season.wins}-{m.season.losses}</span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <PerfGauge value={table.pi[m.team.id]} size={82} />
                <div className="flex-1 space-y-1.5 text-[0.66rem]">
                  <div className="flex justify-between">
                    <span className="text-white/40">Net rating</span>
                    <span className="mono text-white">{m.netRtg > 0 ? "+" : ""}{m.netRtg.toFixed(1)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/40">eFG%</span>
                    <span className="mono text-white">{(m.efg * 100).toFixed(1)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/40">Ritmo</span>
                    <span className="mono text-white">{m.pace.toFixed(1)}</span>
                  </div>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <section className="mt-8">
        <SectionTitle
          kicker="Classifica completa"
          title="Tutte le squadre, ordinate per PI"
          hint="Percentili calcolati sulle 30 squadre della lega. Il PI non è una previsione: è una fotografia dell'efficienza."
        />
        <Card padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left">
              <thead>
                <tr className="border-b border-white/8 text-[0.58rem] uppercase tracking-wider text-fog">
                  <th className="px-4 py-2.5 font-medium">#</th>
                  <th className="px-4 py-2.5 font-medium">Squadra</th>
                  <th className="px-4 py-2.5 text-right font-medium">PI</th>
                  <th className="px-4 py-2.5 text-right font-medium">Record</th>
                  <th className="px-4 py-2.5 text-right font-medium">Net</th>
                  <th className="px-4 py-2.5 text-right font-medium">ORtg</th>
                  <th className="px-4 py-2.5 text-right font-medium">DRtg</th>
                  <th className="px-4 py-2.5 text-right font-medium">eFG%</th>
                  <th className="px-4 py-2.5 text-right font-medium">TOV%</th>
                  <th className="px-4 py-2.5 text-right font-medium">Ritmo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {teams.map((m, i) => (
                  <tr key={m.team.id} className="transition hover:bg-white/[0.02]">
                    <td className="mono px-4 py-2.5 text-[0.65rem] text-white/25">{i + 1}</td>
                    <td className="px-4 py-2.5">
                      <Link href={`/team/${m.team.id}`} className="flex items-center gap-2">
                        <TeamLogo src={m.team.logo} alt={m.team.abbr} size={20} />
                        <span className="text-[0.78rem] font-medium text-white hover:text-lime">{m.team.shortName}</span>
                      </Link>
                    </td>
                    <td className="mono px-4 py-2.5 text-right text-[0.78rem] font-semibold text-lime">{table.pi[m.team.id]}</td>
                    <td className="mono px-4 py-2.5 text-right text-[0.7rem] text-white/60">{m.season.wins}-{m.season.losses}</td>
                    <td className="mono px-4 py-2.5 text-right text-[0.7rem] text-white/80">{m.netRtg > 0 ? "+" : ""}{m.netRtg.toFixed(1)}</td>
                    <td className="mono px-4 py-2.5 text-right text-[0.7rem] text-white/60">{m.offRtg.toFixed(1)}</td>
                    <td className="mono px-4 py-2.5 text-right text-[0.7rem] text-white/60">{m.defRtg.toFixed(1)}</td>
                    <td className="mono px-4 py-2.5 text-right text-[0.7rem] text-white/60">{(m.efg * 100).toFixed(1)}</td>
                    <td className="mono px-4 py-2.5 text-right text-[0.7rem] text-white/60">{(m.tovPct * 100).toFixed(1)}</td>
                    <td className="mono px-4 py-2.5 text-right text-[0.7rem] text-white/60">{m.pace.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <div className="label">Come si calcola il Performance Index</div>
          <p className="mt-2 text-[0.72rem] leading-relaxed text-white/50">
            Ogni metrica diventa un percentile (0-100) rispetto alle altre 29 squadre. Il PI è la media pesata di quei
            percentili: più è alto, più la squadra è forte nel complesso, non solo in una categoria.
          </p>
          <div className="mt-3">
            <PiBreakdown
              items={piComponents(table.rankings[teams[0]?.team.id] ?? table.rankings[Object.keys(table.rankings)[0]]).map((c) => ({
                label: c.label,
                pct: c.pct,
                value: formatMetric(c.key, c.value),
                rank: c.rank,
                of: c.of,
                weight: c.weight,
              }))}
            />
          </div>
          <div className="mt-2 text-[0.6rem] text-white/25">
            Esempio: componenti della squadra prima in classifica.
          </div>
        </Card>
        <div className="space-y-3">
          <Card>
            <div className="label">Note di lettura</div>
            <ul className="mt-2 space-y-2 text-[0.72rem] leading-relaxed text-white/55">
              <li>• Il PI usa percentili, quindi è relativo alla lega: cambia ogni giorno.</li>
              <li>• Non include infortuni, riposi o forza del calendario.</li>
              <li>• Net rating = differenza punti per 100 possessi, il miglior indicatore sintetico.</li>
              <li>• Con 7-8 partite giocate i rating sono ancora rumorosi: il PI va letto come tendenza.</li>
            </ul>
          </Card>
          <Callout tone="amber">
            Il Performance Index è una misura descrittiva, non una previsione. Per le proiezioni partita usa il dossier
            della singola gara, dove il modello applica shrinkage e ancoraggio al mercato.
          </Callout>
        </div>
      </section>
    </main>
  );
}

function formatMetric(key: string, value: number): string {
  switch (key) {
    case "netRtg":
    case "offRtg":
    case "defRtg":
      return value.toFixed(1);
    case "efg":
    case "tovPct":
    case "ftRate":
    case "threeRate":
      return `${(value * 100).toFixed(1)}%`;
    case "astTo":
      return value.toFixed(2);
    case "orb":
      return value.toFixed(1);
    case "pace":
      return value.toFixed(1);
    default:
      return value.toFixed(1);
  }
}
